import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

/** Link shorteners hide where a link really goes, so they're a favourite of scammers. */
const SHORTENERS = new Set([
  'bit.ly', 'bitly.com', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'cutt.ly', 'rebrand.ly',
  'rb.gy', 'shorturl.at', 'tiny.cc', 's.id', 'v.gd', 't.ly', 'shorte.st', 'adf.ly', 'bl.ink', 'short.io', 'tr.ee',
  'qr.ae', 'clck.ru', 'urlz.fr', 'surl.li', 'tinylink.net',
]);

/** Free web addresses used almost only for scams */
const BANNED_TLDS = new Set(['tk', 'ml', 'ga', 'cf', 'gq']);
/** File-like addresses (e.g. "invoice.zip") that are really websites */
const DECEPTIVE_TLDS = new Set(['zip', 'mov']);
/** Cheap addresses that scams use a lot (risky, not banned on their own) */
const RISKY_TLDS = new Set([
  'xyz', 'top', 'click', 'loan', 'work', 'icu', 'buzz', 'rest', 'cam', 'shop', 'vip', 'win', 'bid', 'men', 'date',
  'racing', 'download', 'review', 'country', 'stream', 'party', 'trade', 'cricket', 'gdn', 'kim', 'cyou', 'sbs',
  'cfd', 'monster', 'quest', 'bond', 'lol', 'online', 'site', 'live', 'fun', 'space',
]);

/** Names scammers copy, and the real websites for each */
const BRANDS: Record<string, string[]> = {
  paypal: ['paypal.com'],
  apple: ['apple.com', 'icloud.com'],
  icloud: ['icloud.com', 'apple.com'],
  google: ['google.com', 'google.com.ng', 'youtube.com', 'goo.gl'],
  whatsapp: ['whatsapp.com', 'whatsapp.net', 'wa.me'],
  instagram: ['instagram.com'],
  facebook: ['facebook.com', 'fb.com', 'fb.me'],
  meta: ['meta.com', 'facebook.com'],
  netflix: ['netflix.com'],
  microsoft: ['microsoft.com', 'live.com', 'office.com'],
  amazon: ['amazon.com', 'amazon.co.uk'],
  binance: ['binance.com'],
  dhl: ['dhl.com'],
  opay: ['opayweb.com', 'opay.ng'],
  palmpay: ['palmpay.com'],
  moniepoint: ['moniepoint.com'],
  kuda: ['kuda.com', 'kudabank.com'],
  gtbank: ['gtbank.com'],
  gtco: ['gtcoplc.com', 'gtbank.com'],
  firstbank: ['firstbanknigeria.com'],
  zenithbank: ['zenithbank.com'],
  accessbank: ['accessbankplc.com'],
  ubagroup: ['ubagroup.com'],
  cbn: ['cbn.gov.ng'],
  efcc: ['efcc.gov.ng'],
};

/** Wording that, next to any link, is enough on its own to stop the post */
const STRONG_SCAM_PHRASES = [
  'double your money', 'guaranteed profit', 'guaranteed return', 'claim your prize', 'claim your reward',
  'you have won', "you've won", 'verify your account', 'account suspended', 'account will be closed',
  'your bvn', 'send your bvn', 'bvn number', 'nin verification', 'send me your otp', 'share your otp', 'your otp',
  'your pin', 'atm pin', 'loan approved',
];

/** Wording that adds to the risk when there's also something odd about the link */
const SCAM_PHRASES = [
  'investment opportunity', 'invest and earn', 'earn daily', 'daily profit', 'daily income', 'forex',
  'binary option', 'crypto investment', 'bitcoin investment', 'free giveaway', 'giveaway', 'instant loan',
  'quick loan', 'free recharge', 'recharge card', 'whatsapp me on', 'click here', 'limited slots',
  'work from home and earn', 'make money online', 'cash app',
];

/** Big genuine websites that must never be banned by mistake */
const PROTECTED_DOMAINS = new Set([
  ...Object.values(BRANDS).flat(),
  'youtube.com', 'youtu.be', 'x.com', 'twitter.com', 'tiktok.com', 'linkedin.com', 'spotify.com', 'apple.co',
  'gov.ng', 'who.int', 'nhs.uk', 'cdc.gov', 'nih.gov', 'wikipedia.org', 'easeandbloom.org',
]);

/** Two-part endings, so "shop.com.ng" counts as one website */
const TWO_PART_ENDINGS = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'com.ng', 'org.ng', 'gov.ng', 'edu.ng', 'net.ng', 'co.za', 'com.au',
  'co.ke', 'com.gh', 'co.in', 'com.br',
]);

/** "news.shop.com.ng" -> "shop.com.ng" */
export function registrableDomain(host: string) {
  const labels = host.toLowerCase().replace(/^www\./, '').split('.');
  const lastTwo = labels.slice(-2).join('.');
  return TWO_PART_ENDINGS.has(lastTwo) ? labels.slice(-3).join('.') : lastTwo;
}

/** Websites younger than this are treated as unsafe (scam sites are usually days old) */
const NEW_SITE_DAYS = 30;

/** True for big genuine websites (and their subdomains) */
export function isProtectedDomain(domain: string) {
  const d = domain.toLowerCase();
  return [...PROTECTED_DOMAINS].some((p) => d === p || d.endsWith(`.${p}`));
}

const URL_PATTERN =
  /\b((?:https?:\/\/|www\.)[^\s<>"'()]+|[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.[a-z]{2,24}(?:\/[^\s<>"'()]*)?)/gi;

/** Common endings, so "Node.js" or "e.g." aren't treated as links */
const COMMON_TLDS = new Set([
  'com', 'org', 'net', 'ng', 'co', 'uk', 'io', 'me', 'app', 'dev', 'info', 'biz', 'gov', 'edu', 'ly', 'gl', 'gd', 'cc',
  'us', 'ca', 'de', 'fr', 'za', 'ke', 'gh', 'ai', 'tv', 'link', 'page', 'store', 'blog', 'news', 'ru', 'cn', 'in', 'id',
  'ae', 'st', 'ee', 'at', 'li', 'ink', 'it',
]);

export interface LinkVerdict {
  url: string;
  host: string;
  reason: string;
}

type Where = 'post' | 'comment' | 'message' | 'bio';

const FRIENDLY_REASON: Record<string, string> = {
  shortener: 'Please share the full link instead of a shortened one.',
  default: "This link looks unsafe, so we couldn't post it.",
};

/**
 * Checks links before they're posted (posts, replies, messages, bios).
 * Rules: moderator ban list, link shorteners, banned web addresses, raw IP addresses,
 * disguised or look-alike addresses (e.g. "paypal-login.xyz"), and scam wording next to a link.
 * If GOOGLE_SAFE_BROWSING_KEY is set, Google's list of known dangerous sites is checked too.
 */
@Injectable()
export class LinkSafetyService {
  private readonly logger = new Logger(LinkSafetyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  extractLinks(text: string): { url: string; host: string; explicit: boolean }[] {
    const found: { url: string; host: string; explicit: boolean }[] = [];
    for (const match of (text || '').matchAll(URL_PATTERN)) {
      const raw = match[1].replace(/[.,!?;:]+$/, '');
      const explicit = /^(https?:\/\/|www\.)/i.test(raw);
      let host = '';
      let hasUserInfo = false;
      try {
        const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `http://${raw}`);
        host = parsed.hostname.toLowerCase();
        hasUserInfo = Boolean(parsed.username || parsed.password);
      } catch {
        continue;
      }
      const tld = host.split('.').pop() || '';
      if (!explicit && !COMMON_TLDS.has(tld) && !RISKY_TLDS.has(tld) && !BANNED_TLDS.has(tld)) continue;
      found.push({ url: hasUserInfo ? `${raw} (hidden address)` : raw, host: hasUserInfo ? `@${host}` : host, explicit });
    }
    return found;
  }

  /** Returns the first unsafe link, or null if every link looks fine. */
  async findUnsafeLink(text: string): Promise<LinkVerdict | null> {
    const links = this.extractLinks(text);
    if (links.length === 0) return null;

    const lower = text.toLowerCase();
    const has = (p: string) => new RegExp(`\\b${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(lower);
    const strongWording = STRONG_SCAM_PHRASES.find(has);
    const scamWording = SCAM_PHRASES.filter(has);
    const banned = await this.bannedDomains();

    if (strongWording) {
      const link = links[0];
      return { ...link, host: link.host.replace(/^@/, ''), reason: `scam wording ("${strongWording}") with a link` };
    }

    for (const link of links) {
      const host = link.host.replace(/^@/, '').replace(/^www\./, '');
      const labels = host.split('.');
      const tld = labels[labels.length - 1];
      const parts = host.split(/[.-]/);

      if (link.host.startsWith('@')) return { ...link, host, reason: 'disguised address (contains @)' };
      if ([...banned].some((d) => host === d || host.endsWith(`.${d}`))) return { ...link, host, reason: 'website banned by moderators' };
      if (SHORTENERS.has(host)) return { ...link, host, reason: 'shortener' };
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return { ...link, host, reason: 'raw IP address' };
      if (host.split('.').some((l) => l.startsWith('xn--'))) return { ...link, host, reason: 'disguised characters in address' };
      if (BANNED_TLDS.has(tld)) return { ...link, host, reason: `banned web address ending (.${tld})` };
      if (link.explicit && DECEPTIVE_TLDS.has(tld)) return { ...link, host, reason: `file-like web address (.${tld})` };

      for (const [brand, official] of Object.entries(BRANDS)) {
        if (!parts.includes(brand)) continue;
        const isOfficial = official.some((d) => host === d || host.endsWith(`.${d}`));
        if (!isOfficial) return { ...link, host, reason: `pretends to be ${brand}` };
      }

      let score = 0;
      if (RISKY_TLDS.has(tld)) score += 2;
      if (labels.length > 4) score += 1;
      if ((host.match(/-/g) || []).length >= 3) score += 1;
      if (/\d{4,}/.test(host)) score += 1;
      if (/^http:\/\//i.test(link.url)) score += 1;
      score += scamWording.length > 0 ? 3 : 0;
      if (score >= 4) {
        return { ...link, host, reason: scamWording.length ? `scam wording ("${scamWording[0]}") with a link` : 'several warning signs in the address' };
      }
    }

    // Brand-new websites (looked up in the public domain registry, no key needed)
    for (const link of links) {
      const site = registrableDomain(link.host.replace(/^@/, ''));
      if (isProtectedDomain(site)) continue;
      const days = await this.domainAgeDays(site);
      if (days !== null && days < NEW_SITE_DAYS) {
        return { ...link, host: site, reason: `brand-new website (registered ${days === 0 ? 'today' : `${days} day${days === 1 ? '' : 's'} ago`})` };
      }
    }

    // Google's list of known dangerous sites (optional)
    const google = await this.checkGoogleSafeBrowsing(links.map((l) => l.url));
    if (google) {
      const link = links.find((l) => l.url === google.url) || links[0];
      return { url: link.url, host: link.host, reason: `known dangerous site (${google.threat})` };
    }
    return null;
  }

  /**
   * Stop the post if a link is unsafe, and tell the moderators.
   * Throws a friendly message; nothing is saved.
   */
  async assertSafe(text: string | null | undefined, userId: string, where: Where) {
    if (!text) return;
    const verdict = await this.findUnsafeLink(text);
    if (!verdict) return;

    await this.prisma.report
      .create({
        data: {
          reporterId: null,
          reportedUserId: userId,
          targetType: 'link',
          targetId: verdict.host,
          reason: 'scam_link',
          details: `Blocked a link in a ${where}: ${verdict.url} (${verdict.reason === 'shortener' ? 'link shortener' : verdict.reason})`,
          // Private messages: the team sees only the link, never the rest of the message
          snapshot: where === 'message' ? null : text.slice(0, 2000),
        },
      })
      .catch((err) => this.logger.error(`Could not record blocked link: ${err.message}`));

    throw new BadRequestException(
      `${FRIENDLY_REASON[verdict.reason] || FRIENDLY_REASON.default} If you think we got this wrong, email hello@easeandbloom.org.`,
    );
  }

  /** Registration ages we've already looked up (a day is plenty) */
  private readonly ageCache = new Map<string, { at: number; days: number | null }>();

  /**
   * How many days ago a website was registered, from the public RDAP registry.
   * null when unknown (some country endings don't publish it) or the lookup is slow: never blocks on errors.
   */
  async domainAgeDays(domain: string): Promise<number | null> {
    const cached = this.ageCache.get(domain);
    if (cached && Date.now() - cached.at < 24 * 60 * 60 * 1000) return cached.days;
    let days: number | null = null;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
        signal: controller.signal,
        headers: { Accept: 'application/rdap+json' },
        redirect: 'follow',
      });
      clearTimeout(timer);
      if (res.ok) {
        const data: any = await res.json();
        const registered = (data?.events || []).find((e: any) => e?.eventAction === 'registration')?.eventDate;
        if (registered) {
          const ms = Date.now() - new Date(registered).getTime();
          if (Number.isFinite(ms) && ms >= 0) days = Math.floor(ms / (24 * 60 * 60 * 1000));
        }
      }
    } catch {
      days = null;
    }
    this.ageCache.set(domain, { at: Date.now(), days });
    if (this.ageCache.size > 5000) this.ageCache.clear();
    return days;
  }

  private cachedBanned: { at: number; domains: Set<string> } | null = null;
  private async bannedDomains() {
    if (this.cachedBanned && Date.now() - this.cachedBanned.at < 60_000) return this.cachedBanned.domains;
    const rows = await this.prisma.blockedDomain.findMany({ select: { domain: true } });
    this.cachedBanned = { at: Date.now(), domains: new Set(rows.map((r) => r.domain)) };
    return this.cachedBanned.domains;
  }

  clearBannedCache() {
    this.cachedBanned = null;
  }

  private async checkGoogleSafeBrowsing(urls: string[]): Promise<{ url: string; threat: string } | null> {
    const key = this.config.get<string>('GOOGLE_SAFE_BROWSING_KEY');
    if (!key || urls.length === 0) return null;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client: { clientId: 'easeandbloom', clientVersion: '1.0' },
          threatInfo: {
            threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
            platformTypes: ['ANY_PLATFORM'],
            threatEntryTypes: ['URL'],
            threatEntries: urls.map((u) => ({ url: /^https?:\/\//i.test(u) ? u : `http://${u}` })),
          },
        }),
      });
      clearTimeout(timer);
      if (!res.ok) return null;
      const data: any = await res.json();
      const match = data?.matches?.[0];
      return match ? { url: match.threat?.url?.replace(/^http:\/\//, '') || urls[0], threat: String(match.threatType).toLowerCase().replace(/_/g, ' ') } : null;
    } catch {
      // If Google can't be reached, the other checks still apply
      return null;
    }
  }
}
