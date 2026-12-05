import { Injectable, UnauthorizedException, ConflictException, BadRequestException, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { OAuth2Client } from 'google-auth-library';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { MailService, emailLayout, escapeHtml } from '../mail/mail.service';
import { RateLimiter } from './rate-limiter';
import { UploadsService } from '../uploads/uploads.service';
import { EmailSenderService } from '../email/email-sender.service';

const BCRYPT_ROUNDS = 12;
const RESET_LINK_MINUTES = 30;
const MINUTE = 60 * 1000;
// Compared against when an email has no account, so a wrong email takes as long as a wrong password
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-ease-and-bloom', 10);

/** Bump when the Terms or Privacy Policy change, so we know which version each member agreed to. */
export const TERMS_VERSION = '2026-11-10';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export interface QuizQuestion {
  id: number;
  scenario: string;
  category: string;
  options: {
    id: string;
    text: string;
    isKey: boolean;
  }[];
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly mail: MailService,
    private readonly uploads: UploadsService,
    private readonly emailSender: EmailSenderService,
  ) {}

  private readonly logger = new Logger(AuthService.name);

  // Limits that stop password guessing and email flooding
  private readonly loginByIp = new RateLimiter(30, 15 * MINUTE);
  private readonly loginByEmail = new RateLimiter(8, 15 * MINUTE);
  private readonly forgotByIp = new RateLimiter(10, 60 * MINUTE);
  private readonly forgotByEmail = new RateLimiter(3, 60 * MINUTE);
  private readonly resetByIp = new RateLimiter(20, 15 * MINUTE);
  private readonly changeByUser = new RateLimiter(5, 15 * MINUTE);
  private readonly deleteByUser = new RateLimiter(5, 15 * MINUTE);

  private tooMany(): never {
    throw new HttpException('Too many attempts. Please wait a few minutes and try again.', HttpStatus.TOO_MANY_REQUESTS);
  }

  /**
   * Public web app URL used inside emailed links (password reset, etc.).
   * `APP_PUBLIC_URL` wins, then `APP_URL`. Links must always point at the app,
   * never the marketing site, so an `APP_URL` set to the apex domain is fixed.
   */
  private appUrl() {
    const configured = (
      this.configService.get<string>('APP_PUBLIC_URL') ||
      this.configService.get<string>('APP_URL') ||
      ''
    )
      .trim()
      .replace(/\/+$/, '');

    if (!configured) return 'https://app.easeandbloom.org';

    try {
      const url = new URL(configured);
      if (url.hostname === 'easeandbloom.org' || url.hostname === 'www.easeandbloom.org') {
        this.logger.warn(
          `APP_URL points at the marketing site (${configured}); using the app domain for email links.`,
        );
        url.hostname = 'app.easeandbloom.org';
        return url.toString().replace(/\/+$/, '');
      }
    } catch {
      this.logger.warn(`APP_URL is not a valid URL ("${configured}"); using the app domain for email links.`);
      return 'https://app.easeandbloom.org';
    }

    return configured;
  }

  private readonly quizQuestions: QuizQuestion[] = [
    {
      id: 1,
      category: 'Sisterhood Solidarity',
      scenario: "A sister in the sanctuary community texts: 'I\'m caught out without sanitary pads and my cycle started out of nowhere.' What is your natural instinct?",
      options: [
        { id: 'a', text: "Check my bag/stash for a spare, or share a fast delivery recommendation.", isKey: true },
        { id: 'b', text: "Tell her she should have planned better and change the topic.", isKey: false },
      ],
    },
    {
      id: 2,
      category: 'Emotional Empathy',
      scenario: "A close girlfriend cancels dinner last minute saying: 'My cramps are terrible, I\'m bloated, and feeling completely drained.' What is your response?",
      options: [
        { id: 'a', text: "'Take all the time you need babe! Heat pad, soft blanket, and zero guilt.'", isKey: true },
        { id: 'b', text: "'You are being dramatic, just take a pill and come out.'", isKey: false },
      ],
    },
    {
      id: 3,
      category: 'Universal Care Protocol',
      scenario: "You notice another woman in a shared space discreetly looking anxious and gesturing toward the back of her light trousers. What is the sisterhood protocol?",
      options: [
        { id: 'a', text: "Discreetly step in, let her know quietly, and offer a jacket or cardigan to tie around her waist.", isKey: true },
        { id: 'b', text: "Pretend not to notice and quickly walk past.", isKey: false },
      ],
    },
  ];

  async register(dto: RegisterDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (existingUser) {
      throw new ConflictException('An account with this email address already exists.');
    }

    const existingUsername = await this.prisma.profile.findUnique({
      where: { username: dto.username.toLowerCase() },
    });
    if (existingUsername) {
      throw new ConflictException('This username is already taken. Please choose another.');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        passwordHash,
        termsAcceptedAt: new Date(),
        termsVersion: TERMS_VERSION,
        quizVerified: true,
        quizCompletedAt: new Date(),
        profile: {
          create: {
            username: dto.username.toLowerCase(),
            displayName: dto.displayName,
            avatarUrl: null,
            bio: "Member of the Ease & Bloom community",
          },
        },
      },
      include: { profile: true },
    });

    // One welcome email, never awaited: a delivery problem must not fail the sign-up.
    this.emailSender.sendWelcome(user).catch(() => undefined);

    const token = this.generateToken(user);
    return {
      message: 'Account created successfully! Welcome to Ease & Bloom.',
      user: this.sanitizeUser(user),
      token,
    };
  }

  async login(dto: LoginDto, ip = 'unknown') {
    const email = dto.email.trim().toLowerCase();
    if (!this.loginByIp.hit(ip) || !this.loginByEmail.hit(email)) this.tooMany();

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });

    // Same work either way, so the reply time doesn't reveal which emails have accounts
    const isMatch = await bcrypt.compare(dto.password, user?.passwordHash || DUMMY_HASH);
    if (!user || !isMatch) {
      throw new UnauthorizedException('Invalid email or password.');
    }
    this.loginByEmail.reset(email);

    if (user.isSuspended) {
      throw new UnauthorizedException(user.suspendedReason || 'Account suspended by moderation.');
    }

    // Always sent, whatever her optional email choices are.
    this.sendSignInAlert(user);

    const token = this.generateToken(user);
    return {
      message: 'Welcome back to the Ease & Bloom community.',
      user: this.sanitizeUser(user),
      token,
    };
  }

  async googleAuth(
    credential: string,
    fallbackProfile?: { displayName?: string; avatarUrl?: string },
    consent: { acceptedTerms: boolean; acceptedPledge: boolean } = { acceptedTerms: false, acceptedPledge: false },
  ) {
    let email: string | undefined;
    let name: string | undefined = fallbackProfile?.displayName;
    let picture: string | null = fallbackProfile?.avatarUrl || null;

    const googleClientId = this.configService.get<string>('GOOGLE_CLIENT_ID');

    // 1. Try ID Token verification if it contains 3 segments (JWT format)
    if (credential.includes('.') && credential.split('.').length === 3) {
      try {
        const client = new OAuth2Client(googleClientId);
        const ticket = await client.verifyIdToken({
          idToken: credential,
          audience: googleClientId || undefined,
        });
        const payload = ticket.getPayload();
        if (payload?.email) {
          email = payload.email.toLowerCase();
          name = payload.name || name;
          picture = payload.picture || picture;
        }
      } catch (err) {
        // Fallback: If verification fails due to audience or token format, attempt userinfo
      }
    }

    // 2. If email still not extracted, check Google UserInfo endpoint (works with access tokens)
    if (!email) {
      try {
        const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${credential}` },
        });
        if (response.ok) {
          const data = await response.json();
          if (data.email) {
            email = data.email.toLowerCase();
            name = data.name || name;
            picture = data.picture || picture;
          }
        }
      } catch (err) {
        // Continue
      }
    }

    if (!email) {
      throw new UnauthorizedException('Could not verify your Google credentials. Please try again.');
    }

    // 3. Find existing user
    let user = await this.prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });

    const isNewUser = !user;
    if (!user) {
      // New accounts must agree first (existing members just sign in)
      if (!consent.acceptedTerms || !consent.acceptedPledge) {
        throw new BadRequestException(
          'To create an account, go to Create Account and tick both boxes first.',
        );
      }

      // 4. Create new user & profile
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(`google-oauth-${Date.now()}-${Math.random()}`, salt);

      // Generate a clean username from email or name
      let baseUsername = (email.split('@')[0] || name?.toLowerCase() || 'sister')
        .replace(/[^a-z0-9_]/gi, '')
        .toLowerCase()
        .slice(0, 15);
      if (!baseUsername) baseUsername = 'sister';

      let uniqueUsername = baseUsername;
      let counter = 1;
      while (await this.prisma.profile.findUnique({ where: { username: uniqueUsername } })) {
        uniqueUsername = `${baseUsername.slice(0, 10)}_${Math.floor(1000 + Math.random() * 9000)}`;
        counter++;
        if (counter > 5) break;
      }

      user = await this.prisma.user.create({
        data: {
          email,
          passwordHash,
          hasPassword: false,
          termsAcceptedAt: new Date(),
          termsVersion: TERMS_VERSION,
            quizVerified: true,
          quizCompletedAt: new Date(),
          profile: {
            create: {
              username: uniqueUsername,
              displayName: name || 'Sister',
              avatarUrl: picture,
              bio: 'Member of the Ease & Bloom community',
            },
          },
        },
        include: { profile: true },
      });
    }

    // Only a brand-new account gets the welcome email; existing members get the
    // same sign-in alert as a password sign-in.
    if (isNewUser) {
      this.emailSender.sendWelcome(user).catch(() => undefined);
    } else {
      this.sendSignInAlert(user);
    }

    const token = this.generateToken(user);
    return {
      message: 'Signed in successfully with Google!',
      user: this.sanitizeUser(user),
      token,
      /** True the first time, so the app can show the welcome steps */
      isNewUser,
    };
  }

  getGoogleClientId(): string {
    return this.configService.get<string>('GOOGLE_CLIENT_ID') || '';
  }

  getQuizQuestions() {
    // Return questions without revealing the key answer flag to client
    return this.quizQuestions.map((q) => ({
      id: q.id,
      category: q.category,
      scenario: q.scenario,
      options: q.options.map((o) => ({ id: o.id, text: o.text })),
    }));
  }

  async verifyQuiz(userId: string, answers: string[]) {
    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        quizVerified: true,
        quizCompletedAt: new Date(),
      },
      include: { profile: true },
    });

    const token = this.generateToken(updatedUser);
    return {
      message: 'Welcome to Ease & Bloom! You have unlocked full community participation.',
      user: this.sanitizeUser(updatedUser),
      token,
    };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
    if (!user) {
      throw new UnauthorizedException('User session invalid.');
    }
    return this.sanitizeUser(user);
  }

  /**
   * "Forgot password": email a single-use link that works for 30 minutes.
   * Always gives the same answer, so nobody can use it to find out who has an account.
   */
  async forgotPassword(rawEmail: string, ip = 'unknown') {
    if (!this.forgotByIp.hit(ip)) this.tooMany();
    const email = rawEmail.trim().toLowerCase();
    const answer = {
      message: `If there's an account with that email, we've sent a link to reset your password. It works for ${RESET_LINK_MINUTES} minutes.`,
      // Lets the page warn honestly when the server has no email provider yet,
      // without revealing whether this particular address has an account.
      mailConfigured: this.mail.isConfigured,
    };
    if (!this.forgotByEmail.hit(email)) return answer;

    const user = await this.prisma.user.findUnique({ where: { email }, include: { profile: true } });
    if (!user || user.isSuspended) return answer;

    await this.sendResetLink(user);
    return answer;
  }

  /** Signed-in: send a link to her own email (used to set a password on a Google account). */
  async sendPasswordLinkToMe(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { profile: true } });
    if (!user) throw new UnauthorizedException();
    if (!this.forgotByEmail.hit(user.email)) this.tooMany();
    await this.sendResetLink(user);
    return { message: `We've sent a link to ${user.email}. It works for ${RESET_LINK_MINUTES} minutes.` };
  }

  private async sendResetLink(user: { id: string; email: string; hasPassword: boolean; profile?: { displayName?: string | null } | null }) {
    // A fresh secret; only its hash is stored. Older unused links stop working.
    const secret = randomBytes(32).toString('base64url');
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
      this.prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: sha256(secret),
          expiresAt: new Date(Date.now() + RESET_LINK_MINUTES * MINUTE),
        },
      }),
    ]);

    const link = `${this.appUrl()}/reset-password?token=${secret}`;
    const name = escapeHtml(user.profile?.displayName || 'there');
    const action = user.hasPassword ? 'reset your password' : 'set a password';
    // Not awaited: the reply shouldn't take longer just because the account exists
    this.mail
      .send({
        to: user.email,
        subject: user.hasPassword ? 'Reset your Ease & Bloom password' : 'Set your Ease & Bloom password',
        text: `Hi ${user.profile?.displayName || 'there'},\n\nTap this link to ${action}. It works once, for ${RESET_LINK_MINUTES} minutes:\n${link}\n\nDidn't ask for this? You can ignore this email. Your password won't change.`,
        html: emailLayout(
          user.hasPassword ? 'Reset your password' : 'Set your password',
          `<p>Hi ${name},</p>
           <p>Tap the button to ${action}. The link works once, for ${RESET_LINK_MINUTES} minutes.</p>
           <p style="padding:12px 0"><a href="${link}" style="display:inline-block;background:#FE6CC5;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:999px">${user.hasPassword ? 'Reset password' : 'Set password'}</a></p>
           <p style="font-size:12px;color:#9C918A">Didn't ask for this? You can ignore this email. Your password won't change.</p>`,
        ),
      })
      .catch(() => undefined);
  }

  /** Use the emailed link to choose a new password. Signs out every other device. */
  async resetPassword(secret: string, newPassword: string, ip = 'unknown') {
    if (!this.resetByIp.hit(ip)) this.tooMany();

    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: sha256(secret) },
      include: { user: { include: { profile: true } } },
    });
    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now() || record.user.isSuspended) {
      throw new BadRequestException('This link has expired or was already used. Please ask for a new one.');
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash, hasPassword: true, passwordChangedAt: now },
      }),
      this.prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: now } }),
      this.prisma.passwordResetToken.deleteMany({ where: { userId: record.userId, id: { not: record.id } } }),
    ]);
    this.loginByEmail.reset(record.user.email);
    this.sendPasswordChangedEmail(record.user);

    return { message: 'Your password has been updated. You can sign in with it now.' };
  }

  /** Settings: change password with the current one. This device stays signed in; others are signed out. */
  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    if (!this.changeByUser.hit(userId)) this.tooMany();

    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { profile: true } });
    if (!user) throw new UnauthorizedException();
    if (!user.hasPassword) {
      throw new BadRequestException('You sign in with Google. Use "Set a password" to get a link by email.');
    }

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      // 400, not 401, so the app doesn't treat it as being signed out
      throw new BadRequestException("Your current password isn't right.");
    }
    if (await bcrypt.compare(newPassword, user.passwordHash)) {
      throw new BadRequestException('Choose a password different from your current one.');
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, passwordChangedAt: new Date() },
      include: { profile: true },
    });
    await this.prisma.passwordResetToken.deleteMany({ where: { userId } });
    this.changeByUser.reset(userId);
    this.sendPasswordChangedEmail(user);

    return {
      message: 'Password changed. Other devices have been signed out.',
      // A fresh sign-in for this device, since older ones no longer work
      token: this.generateToken(updated),
      user: this.sanitizeUser(updated),
    };
  }

  /**
   * Delete her account and everything that belongs to it: profile, posts (and their replies,
   * likes and photos), replies, likes, votes, notes, follows, conversations and messages,
   * memberships, notifications and crisis records. Needs her password (or typing DELETE for
   * Google accounts). Can't be undone.
   */
  async deleteAccount(userId: string, input: { password?: string; confirmation?: string }) {
    if (!this.deleteByUser.hit(userId)) this.tooMany();

    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { profile: true } });
    if (!user) throw new UnauthorizedException();

    if (user.hasPassword) {
      const ok = await bcrypt.compare(input.password || '', user.passwordHash);
      if (!ok) throw new BadRequestException("Your password isn't right.");
    } else if ((input.confirmation || '').trim().toUpperCase() !== 'DELETE') {
      throw new BadRequestException('Type DELETE to confirm.');
    }

    // Never leave the app without an admin, and keep the official communities
    const otherAdmin = await this.prisma.user.findFirst({
      where: { role: 'SUPER_ADMIN', id: { not: userId } },
      orderBy: { createdAt: 'asc' },
    });
    if (user.role === 'SUPER_ADMIN' && !otherAdmin) {
      throw new BadRequestException(
        "You're the only admin, so this account can't be deleted. Make someone else an admin first.",
      );
    }
    const ownsCommunities = await this.prisma.community.count({ where: { creatorId: userId } });
    if (ownsCommunities > 0) {
      if (!otherAdmin) {
        throw new BadRequestException('Please email hello@easeandbloom.org to delete this account.');
      }
      await this.prisma.community.updateMany({ where: { creatorId: userId }, data: { creatorId: otherAdmin.id } });
    }

    // What to recount on other people's posts afterwards
    const [reactions, comments, votes, posts] = await Promise.all([
      this.prisma.reaction.findMany({ where: { userId }, select: { postId: true } }),
      this.prisma.comment.findMany({ where: { authorId: userId }, select: { postId: true } }),
      this.prisma.pollVote.findMany({ where: { userId }, select: { pollId: true, optionId: true } }),
      this.prisma.post.findMany({ where: { authorId: userId }, select: { id: true, mediaUrls: true } }),
    ]);
    const ownPostIds = new Set(posts.map((p) => p.id));
    const touchedPostIds = [...new Set([...reactions, ...comments].map((r) => r.postId))].filter((id) => !ownPostIds.has(id));
    const touchedPollIds = [...new Set(votes.map((v) => v.pollId))];
    const touchedOptionIds = [...new Set(votes.map((v) => v.optionId))];
    const photos = [user.profile?.avatarUrl, ...posts.flatMap((p) => p.mediaUrls || [])];

    await this.prisma.$transaction([
      // Records that only mention her by id
      this.prisma.notification.deleteMany({ where: { actorId: userId } }),
      this.prisma.crisisEscalationLog.deleteMany({ where: { userId } }),
      // Whole conversations she was in (the other person can't reply to a deleted account)
      this.prisma.conversation.deleteMany({ where: { participants: { some: { userId } } } }),
      // Everything else is linked to her account and goes with it
      this.prisma.user.delete({ where: { id: userId } }),
    ]);

    // Bring the counters on other people's posts and polls back in line
    for (const postId of touchedPostIds) {
      const [likes, hugs, bookmarks, replies] = await Promise.all([
        this.prisma.reaction.count({ where: { postId, reactionType: 'like' } }),
        this.prisma.reaction.count({ where: { postId, reactionType: 'hug_support' } }),
        this.prisma.reaction.count({ where: { postId, reactionType: 'bookmark' } }),
        this.prisma.comment.count({ where: { postId } }),
      ]);
      await this.prisma.post
        .update({ where: { id: postId }, data: { likesCount: likes, hugsCount: hugs, bookmarksCount: bookmarks, commentsCount: replies } })
        .catch(() => undefined);
    }
    for (const optionId of touchedOptionIds) {
      const count = await this.prisma.pollVote.count({ where: { optionId } });
      await this.prisma.pollOption.update({ where: { id: optionId }, data: { votesCount: count } }).catch(() => undefined);
    }
    for (const pollId of touchedPollIds) {
      const count = await this.prisma.pollVote.count({ where: { pollId } });
      await this.prisma.poll.update({ where: { id: pollId }, data: { totalVotes: count } }).catch(() => undefined);
    }

    // Her photos in storage, then a goodbye email (both best effort)
    await this.uploads.deleteByUrls(photos).catch(() => 0);
    this.mail
      .send({
        to: user.email,
        subject: 'Your Ease & Bloom account has been deleted',
        text: `Hi ${user.profile?.displayName || 'there'},\n\nYour Ease & Bloom account and everything in it have been deleted, as you asked. Copies in our backups are removed within 30 days.\n\nIf you didn't do this, reply to this email straight away.\n\nThank you for being part of Ease & Bloom. You're always welcome back.`,
        html: emailLayout(
          'Your account has been deleted',
          `<p>Hi ${escapeHtml(user.profile?.displayName || 'there')},</p>
           <p>Your Ease &amp; Bloom account and everything in it have been deleted, as you asked. Copies in our backups are removed within 30 days.</p>
           <p>If you didn't do this, reply to this email straight away.</p>
           <p>Thank you for being part of Ease &amp; Bloom. You're always welcome back.</p>`,
        ),
      })
      .catch(() => undefined);

    return { message: 'Your account has been deleted.' };
  }

  /**
   * "Someone signed in" alert. Always sent (not an optional email); repeated
   * sign-ins within 15 minutes are treated as the same event.
   */
  private sendSignInAlert(user: {
    id: string;
    email: string;
    lastSignInAlertAt?: Date | null;
    profile?: { displayName?: string | null } | null;
  }) {
    const now = new Date();
    if (user.lastSignInAlertAt && now.getTime() - user.lastSignInAlertAt.getTime() < 15 * MINUTE) {
      return;
    }
    this.prisma.user
      .update({ where: { id: user.id }, data: { lastSignInAlertAt: now } })
      .catch(() => undefined);

    const name = escapeHtml(user.profile?.displayName || 'there');
    this.mail
      .send({
        to: user.email,
        subject: 'New sign-in to your Ease & Bloom account',
        text: `Hi ${user.profile?.displayName || 'there'},\n\nSomeone just signed in to your Ease & Bloom account.\n\nIf this was you, no need to do anything.\n\nIf it wasn't, reset your password straight away at ${this.appUrl()}/forgot-password and reply to this email.`,
        html: emailLayout(
          'New sign-in',
          `<p>Hi ${name},</p>
           <p>Someone just signed in to your Ease &amp; Bloom account.</p>
           <p><b>If this was you,</b> no need to do anything.</p>
           <p><b>If it wasn't,</b> <a href="${this.appUrl()}/forgot-password" style="color:#E0399B">reset your password</a> straight away and reply to this email.</p>`,
        ),
      })
      .catch(() => undefined);
  }

  private sendPasswordChangedEmail(user: { email: string; profile?: { displayName?: string | null } | null }) {
    const name = escapeHtml(user.profile?.displayName || 'there');
    this.mail
      .send({
        to: user.email,
        subject: 'Your Ease & Bloom password was changed',
        text: `Hi ${user.profile?.displayName || 'there'},\n\nYour Ease & Bloom password was just changed, and other devices were signed out.\n\nIf this wasn't you, reset your password straight away at ${this.appUrl()}/forgot-password and reply to this email.`,
        html: emailLayout(
          'Your password was changed',
          `<p>Hi ${name},</p>
           <p>Your Ease &amp; Bloom password was just changed, and other devices were signed out.</p>
           <p><b>Wasn't you?</b> <a href="${this.appUrl()}/forgot-password" style="color:#E0399B">Reset your password</a> straight away and reply to this email.</p>`,
        ),
      })
      .catch(() => undefined);
  }

  private generateToken(user: any) {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
      quizVerified: user.quizVerified,
    });
  }

  private sanitizeUser(user: any) {
    const { passwordHash, passwordResetTokens, emailPreferencesToken, ...sanitized } = user;
    return sanitized;
  }
}
