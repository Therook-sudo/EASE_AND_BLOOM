'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, ChevronDown, CircleCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../lib/auth-store';
import AuthModal from '../../components/auth/AuthModal';
import ProfileModal from '../../components/auth/ProfileModal';
import CreatePostModal from '../../components/feed/CreatePostModal';
import { AppSidebar } from '../../components/layout/AppSidebar';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { BunnyLoader } from '../../components/ui/BunnyLoader';
import { toast } from '../../components/ui/Toast';
import { CHALLENGE_CHECK_NOW_EVENT, CHALLENGE_UPDATED_EVENT } from '../../components/challenge/ChallengeWatcher';
import { ChallengeBanner } from '../../components/challenge/ChallengeBanner';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { startChallengeTask } from '../../lib/challengeTask';

type DayState = 'done' | 'partial' | 'missed' | 'today' | 'upcoming' | 'invite';

interface TaskPart {
  part: number;
  title: string;
  points: number;
  check: string;
  needsPost: boolean;
  button: string | null;
  done: boolean;
  /** Part 2 opens at noon and Part 3 at 6pm (Lagos time) */
  open: boolean;
  opensAt: string;
}

/** "12pm", "6pm" in Lagos time */
function lagosHour(iso: string) {
  const h = Number(new Date(iso).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', hour: 'numeric', hour12: false }));
  if (h === 0) return 'midnight';
  if (h === 12) return '12pm';
  return h < 12 ? `${h}am` : `${h - 12}pm`;
}

interface ChallengeData {
  challenge: {
    name: string;
    startsAt: string;
    endsAt: string;
    winnersRevealed: string;
    totalDays: number;
    invitePoints: number;
    inviteFullPointsFor: number;
    inviteExtraPoints: number;
  };
  now: string;
  phase: 'before' | 'live' | 'closed';
  joined: boolean;
  today: {
    day: number;
    title: string;
    points: number;
    check: string;
    isInviteDay: boolean;
    needsPost: boolean;
    done: boolean;
    pinnedPostId: string | null;
    /** Three-part days: each part has its own button and points */
    parts: TaskPart[] | null;
  } | null;
  day19: { replies: number; needed: number } | null;
  totals: { total: number; tasks: number; invites: number };
  tracker: {
    day: number;
    state: DayState;
    title: string | null;
    points: number | null;
    parts: { part: number; title: string; points: number; done: boolean }[] | null;
  }[];
  invites: { userId: string; username: string | null; displayName: string; avatarUrl: string | null; points: number }[];
  nextInvitePoints: number;
}

interface Match {
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

/** The button that takes her to where today's task is done */
const GO_LABEL: Record<string, string> = {
  profile_complete: 'Edit my profile',
  community_post: 'Find a community',
  comments_on_posts: 'Comment now',
  comments_on_strangers: 'Comment now',
  explore_comments: 'Comment on stories',
  like_and_comment: 'Go to Explore',
  pinned_reply: 'Answer now',
};

/** The button on each posting day, worded to match that day's task */
const POST_LABEL: Record<number, string> = {
  2: 'Say hi',
  4: 'Share my motivation',
  8: 'Share my tip',
  10: 'Share my quote',
  11: 'Give a shout-out',
  12: 'Share my takeaway',
  14: 'Share my hot take',
  15: 'Share my advice',
  17: 'Share my win',
  18: 'Share what helps',
  19: 'Start a conversation',
  20: 'Post my photo',
  21: 'Share my favourite',
  22: 'Write my thank-you',
  23: 'Share my goal',
  25: 'Write my note',
};

/** What to say when she taps "Mark as done" but it doesn't count yet */
const NOT_YET: Record<string, string> = {
  profile_complete: "We can't see a profile photo and a bio yet. Add both, then tap Mark as done again.",
  post_created: "We can't see your challenge post yet. Tap the button above to share it, then tap Mark as done again.",
  community_post: "We can't see your challenge post in a community yet. Tap Find a community here, join one and post there, then try again.",
  comments_on_strangers: "Almost! Tap Comment now here first, then comment on 3 different posts from women you don't follow yet.",
  comments_on_posts: 'Almost! Tap Comment now here first, then leave kind comments on 5 different posts by other Bloomers.',
  explore_comments: 'Almost! Tap Comment on stories here first, then comment on 2 different stories in Explore.',
  like_and_comment: 'Almost! Tap Go to Explore here first, then like 2 posts there and leave a comment on each.',
  pinned_reply: "We can't see your answer yet. Tap Answer now here, reply to the question with a few words, then try again.",
  post_with_mentions: "We can't see your challenge post that tags your friend yet. Tap the button above and type @ and her username.",
  post_gets_replies:
    'Your post needs replies from 5 different Bloomers. They can reply any time before 25th December, and your points are added when the 5th reply comes in.',
  post_with_image: "We can't see your challenge photo post yet. Tap Post my photo above, add your photo with a few words, then try again.",
};

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
// 1st December 2026 is a Tuesday, so the calendar starts one space in
const DECEMBER_STARTS_ON = 1;

function timeLeft(target: string, now: string) {
  const ms = new Date(target).getTime() - new Date(now).getTime();
  const days = Math.floor(ms / 86_400_000);
  if (days >= 2) return `${days} days to go`;
  const hours = Math.max(1, Math.round(ms / 3_600_000));
  return `${hours} hour${hours === 1 ? '' : 's'} to go`;
}

export default function ChallengePage() {
  const router = useRouter();
  const { isAuthenticated, isReady, openAuthModal } = useAuthStore();
  const [data, setData] = useState<ChallengeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notYet, setNotYet] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);
  // The part of a three-part day she is writing for (null on one-task days)
  const [composePart, setComposePart] = useState<TaskPart | null>(null);
  const [openDay, setOpenDay] = useState<number | null>(null);
  const inviteRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const auth = useAuthStore.getState();
    // Wait until her saved sign-in has been restored
    if (!auth.isReady) return;
    if (!auth.isAuthenticated) {
      setLoading(false);
      return;
    }
    try {
      setData(await apiRequest<ChallengeData>('/challenge/me'));
    } catch {
      // keep what we had
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, isAuthenticated, isReady]);
  useRefreshOnReturn(load, { intervalMs: 60_000 });
  useEffect(() => {
    window.addEventListener(CHALLENGE_UPDATED_EVENT, load);
    return () => window.removeEventListener(CHALLENGE_UPDATED_EVENT, load);
  }, [load]);

  const join = async () => {
    setJoining(true);
    try {
      setData(await apiRequest<ChallengeData>('/challenge/join', { method: 'POST' }));
      toast("You're in! We're so glad you're joining us 🌸", 'success');
    } catch (err: any) {
      toast(err?.message || "We couldn't sign you up just now. Please try again.", 'error');
    } finally {
      setJoining(false);
    }
  };

  /** `part` is the part of a three-part day whose button she tapped. */
  const goDoIt = (part?: TaskPart) => {
    const t = data?.today;
    if (!t) return;
    setNotYet('');
    const check = part?.check || t.check;
    // From here, what she does for today's task (or this part of it) counts, until midnight
    startChallengeTask(t.day, check, part?.part);
    if (t.isInviteDay) return inviteRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (part ? part.needsPost : t.needsPost) {
      setComposePart(part || null);
      return setComposeOpen(true);
    }
    if (check === 'community_post') return router.push('/communities');
    if (check === 'explore_comments' || check === 'like_and_comment') return router.push('/explore');
    if (check === 'pinned_reply' && t.pinnedPostId) return router.push(`/p/${t.pinnedPostId}`);
    if (t.check === 'profile_complete') return useAuthStore.getState().openProfileModal();
    router.push('/');
  };

  const markAsDone = async () => {
    if (!data?.today) return;
    setChecking(true);
    setNotYet('');
    try {
      const res = await apiRequest<{ done: boolean; partsDone?: number; partsTotal?: number }>('/challenge/check', {
        method: 'POST',
      });
      const parts = data.today.parts;
      if (res.done) {
        // The "Day done!" pop-up shares the good news
        window.dispatchEvent(new Event(CHALLENGE_CHECK_NOW_EVENT));
        await load();
      } else if (parts) {
        window.dispatchEvent(new Event(CHALLENGE_CHECK_NOW_EVENT));
        await load();
        setNotYet(
          res.partsDone
            ? `${res.partsDone} of ${res.partsTotal} parts count so far. Start each part you still want to do with its own button above, then tap Mark as done again.`
            : "We can't see any part yet. Start each part with its own button above (every post needs its own part's button), then tap Mark as done again.",
        );
      } else {
        setNotYet(NOT_YET[data.today.check] || "We can't see it yet. Give it another go, then try again.");
      }
    } catch (err: any) {
      setNotYet(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  const t = data?.today;
  const daysDone = data ? data.tracker.filter((d) => d.state === 'done').length : 0;

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex justify-center">
      <AuthModal />
      <ProfileModal />
      <AppSidebar />
      <CreatePostModal
        isOpen={composeOpen}
        onClose={() => setComposeOpen(false)}
        challenge={
          t && composePart
            ? { day: t.day, title: composePart.title, part: composePart.part, partsTotal: t.parts?.length }
            : t?.needsPost
            ? { day: t.day, title: t.title }
            : undefined
        }
        onPostCreated={() => {
          setComposeOpen(false);
          // Her post is on the feed straight away, and the "Day done!" pop-up follows
          router.push('/');
        }}
      />

      <div className="w-full max-w-2xl mx-auto lg:mx-0 lg:flex-1 bg-white min-h-screen lg:border-x border-[#EBE5DF] flex flex-col shadow-sm pb-20">
        {/* Same header as Explore: back arrow and the logo */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#EBE5DF] px-4 py-3 flex items-center space-x-3">
          <Link
            href="/"
            className="p-1.5 text-stone-600 hover:text-[#B5176F] rounded-full hover:bg-stone-100 transition-colors"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <BrandLogo variant="header" />
        </header>

        <div className="px-4 pt-4 pb-3">
          <ChallengeBanner />
        </div>

        {loading ? (
          <div className="py-20 flex justify-center">
            <BunnyLoader />
          </div>
        ) : !isAuthenticated ? (
          <Card>
            <p className="text-sm text-stone-600">Sign in to join the challenge.</p>
            <PrimaryButton onClick={() => openAuthModal('login')}>Sign in</PrimaryButton>
          </Card>
        ) : !data ? (
          <p className="px-5 py-10 text-center text-sm text-stone-500">
            The challenge didn't load. Please close the page and open it again.
          </p>
        ) : (
          <div className="space-y-3 px-3">
            {/* Not joined yet: the very first thing she sees is how to start */}
            {!data.joined && data.phase !== 'closed' && (
              <Card>
                <p className="text-[15px] font-bold text-[#2C2623]">Start here</p>
                <ol className="mt-3 space-y-3">
                  <Step n={1}>Tap the button below to join.</Step>
                  <Step n={2}>
                    Come back every day for that day's task. A new one opens at midnight.
                  </Step>
                  <Step n={3}>Start each task with the button on this page, then tap Mark as done to collect your points.</Step>
                </ol>
                <PrimaryButton onClick={join} disabled={joining}>
                  {joining ? 'Joining…' : 'Join the challenge'}
                </PrimaryButton>
                <p className="mt-3 text-center text-xs text-stone-400">
                  {data.phase === 'before'
                    ? `Starts 1st December at midnight · ${timeLeft(data.challenge.startsAt, data.now)}`
                    : `We're on Day ${t?.day ?? 1}. It's not too late to join!`}
                </p>
              </Card>
            )}

            {/* Joined, before it starts */}
            {data.joined && data.phase === 'before' && (
              <Card>
                <p className="text-[15px] font-bold text-[#2C2623]">You're in!</p>
                <p className="mt-1 text-sm leading-relaxed text-stone-600">
                  Your first task opens at midnight on 1st December. Come back here then, or tap the reminder we send
                  you in the morning.
                </p>
                <p className="mt-3 text-xs text-stone-400">{timeLeft(data.challenge.startsAt, data.now)}</p>
              </Card>
            )}

            {/* After it ends */}
            {data.phase === 'closed' && (
              <Card>
                <p className="text-[15px] font-bold text-[#2C2623]">The challenge is closed.</p>
                <p className="mt-1 text-sm leading-relaxed text-stone-600">
                  Thank you for blooming with us! Winners will be revealed on {data.challenge.winnersRevealed}.
                </p>
                <p className="mt-3 text-xs text-stone-400">Stay tuned for the next challenge.</p>
              </Card>
            )}

            {/* Today's task, styled like a post */}
            {data.joined && data.phase === 'live' && t && (
              <Card>
                <div className="flex items-center justify-between">
                  <p className="text-[15px] font-bold text-[#2C2623]">Today's task</p>
                  <p className="text-xs text-stone-500">
                    Day {t.day} of {data.challenge.totalDays}
                  </p>
                </div>
                <p className="mt-2 text-[15px] leading-relaxed text-[#2C2623]">{t.title}</p>
                <p className="mt-1.5 text-xs text-stone-500">
                  {t.isInviteDay
                    ? 'Points for every friend you add'
                    : t.parts
                    ? `Each part counts on its own · up to ${t.points} points · only counts today`
                    : `Worth ${t.points} points · only counts today`}
                </p>

                {t.parts && (
                  <>
                    <ul className="mt-4 space-y-3">
                      {t.parts.map((p) => (
                        <li key={p.part} className="rounded-2xl border border-black/[0.07] px-4 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="flex items-center gap-1.5 text-xs font-bold text-[#2C2623]">
                              {p.done ? (
                                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#FE6CC5]">
                                  <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />
                                </span>
                              ) : (
                                <span className="h-4 w-4 rounded-full border-2 border-stone-300" aria-hidden />
                              )}
                              Part {p.part}
                            </p>
                            <p className={`text-xs ${p.done ? 'font-semibold text-[#E0479E]' : 'text-stone-500'}`}>
                              {p.done ? `+${p.points} points` : `${p.points} points`}
                            </p>
                          </div>
                          <p className="mt-1.5 text-sm leading-relaxed text-[#2C2623]">{p.title}</p>
                          {!p.done && !p.open && (
                            <p className="mt-2.5 inline-block rounded-full border border-black/[0.1] px-4 py-1.5 text-xs font-semibold text-stone-500">
                              Opens at {lagosHour(p.opensAt)}
                            </p>
                          )}
                          {!p.done && p.open && (
                            <button
                              type="button"
                              onClick={() => goDoIt(p)}
                              className="mt-2.5 rounded-full bg-[#FE6CC5] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#E02885] transition-colors"
                            >
                              {p.button || (p.needsPost ? 'Write my post' : GO_LABEL[p.check] || 'Start')}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs font-semibold text-stone-600">
                      {t.parts
                        .map((p) =>
                          p.done ? `Part ${p.part} done` : p.open ? `Part ${p.part} to go` : `Part ${p.part} opens at ${lagosHour(p.opensAt)}`,
                        )
                        .join(', ')}
                    </p>
                  </>
                )}

                <div className="mt-4 border-t border-black/[0.06] pt-3">
                  {t.done ? (
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-[#E0479E]">
                      <Check className="w-4 h-4" />
                      {t.parts ? `All three parts done! ${t.points} points added. See you tomorrow.` : `Done! ${t.points} points added. See you tomorrow.`}
                    </p>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        {!t.parts && (
                        <button
                          type="button"
                          onClick={() => goDoIt()}
                          className="rounded-full bg-[#FE6CC5] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#E02885] transition-colors"
                        >
                          {t.isInviteDay ? 'Add a friend' : t.needsPost ? POST_LABEL[t.day] || 'Write my post' : GO_LABEL[t.check] || 'Start'}
                        </button>
                        )}
                        {!t.isInviteDay && (
                          <button
                            type="button"
                            onClick={markAsDone}
                            disabled={checking}
                            className="flex items-center gap-1.5 rounded-full border border-black/[0.1] px-3.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-black/[0.03] disabled:opacity-60 transition-colors"
                          >
                            <CircleCheck className="w-3.5 h-3.5" />
                            {checking ? 'Checking…' : 'Mark as done'}
                          </button>
                        )}
                      </div>
                      {notYet ? (
                        <p className="mt-3 text-xs leading-relaxed text-[#B5176F]">{notYet}</p>
                      ) : (
                        !t.isInviteDay && (
                          <p className="mt-3 text-xs leading-relaxed text-stone-500">
                            {t.parts
                              ? t.parts.every((p) => p.open)
                                ? 'All three parts are open until midnight. Do each one with its own button, then tap Mark as done.'
                                : 'Part 2 opens at 12pm and Part 3 at 6pm, and each stays open until midnight. Do each part with its own button, then tap Mark as done.'
                              : 'Do the task first, then tap Mark as done.'}
                          </p>
                        )
                      )}
                    </>
                  )}
                </div>
              </Card>
            )}

            {data.joined && data.day19 && (
              <p className="px-2 text-xs leading-relaxed text-stone-500">
                Your Day 19 post has replies from {data.day19.replies} of {data.day19.needed} Bloomers so far. Your
                points are added as soon as the 5th one replies.
              </p>
            )}

            {/* Points, like the numbers on a profile */}
            {data.joined && (
              <Card>
                <div className="grid grid-cols-3 text-center">
                  <Stat value={data.totals.total} label="Points" />
                  <Stat value={daysDone} label={daysDone === 1 ? 'Day done' : 'Days done'} />
                  <Stat value={data.invites.length} label={data.invites.length === 1 ? 'Friend added' : 'Friends added'} />
                </div>
              </Card>
            )}

            {/* December calendar */}
            {data.joined && (
              <Card>
                <p className="text-[15px] font-bold text-[#2C2623]">Your December</p>
                <p className="mt-0.5 text-xs text-stone-500">Tap a pink day to see what you did.</p>
                <div className="mt-4 grid grid-cols-7 gap-y-2 text-center">
                  {WEEKDAYS.map((w, i) => (
                    <span key={i} className="text-[10px] font-semibold text-stone-400">
                      {w}
                    </span>
                  ))}
                  {Array.from({ length: DECEMBER_STARTS_ON }).map((_, i) => (
                    <span key={`gap-${i}`} />
                  ))}
                  {data.tracker.map((d) => {
                    const canOpen = Boolean(d.title) && d.state !== 'today';
                    return (
                      <button
                        key={d.day}
                        type="button"
                        disabled={!canOpen}
                        onClick={() => setOpenDay(openDay === d.day ? null : d.day)}
                        aria-label={`${d.day} December${d.state === 'done' ? ', done' : d.state === 'partial' ? ', some parts done' : d.state === 'today' ? ', today' : ''}`}
                        className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs transition-colors ${
                          d.state === 'done'
                            ? 'bg-[#FE6CC5] font-bold text-white'
                            : d.state === 'partial'
                            ? 'bg-[#FFD6EE] font-bold text-[#B5176F]'
                            : d.state === 'today'
                            ? 'bg-white font-bold text-[#E0479E] ring-2 ring-[#FE6CC5]'
                            : d.state === 'upcoming'
                            ? 'text-stone-600'
                            : 'text-stone-300'
                        } ${openDay === d.day ? 'ring-2 ring-[#F3B8D4] ring-offset-1' : ''}`}
                      >
                        {d.day}
                      </button>
                    );
                  })}
                </div>
                {openDay && <DayDetail day={data.tracker.find((d) => d.day === openDay)!} />}
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-500">
                  <Legend dot="bg-[#FE6CC5]" label="Done" />
                  <Legend dot="bg-[#FFD6EE]" label="Some parts done" />
                  <Legend dot="ring-2 ring-[#FE6CC5]" label="Today" />
                  <Legend dot="bg-stone-200" label="Missed" />
                </div>
              </Card>
            )}

            {/* Invites */}
            {data.joined && (
              <div ref={inviteRef}>
                <InviteBox data={data} onAdded={setData} />
              </div>
            )}

            {data.phase === 'live' && data.joined && (
              <p className="px-2 text-center text-xs text-stone-400">
                Ends 25th December at midnight · {timeLeft(data.challenge.endsAt, data.now)}
              </p>
            )}

            <HowItWorks data={data} />
          </div>
        )}
      </div>
    </div>
  );
}

function DayDetail({ day }: { day: ChallengeData['tracker'][number] }) {
  if (!day) return null;
  return (
    <div className="mt-4 border-t border-black/[0.06] pt-3 text-xs leading-relaxed text-stone-600">
      {day.parts ? (
        <>
          <p className="font-bold text-[#2C2623]">{day.day} December</p>
          <ul className="mt-1.5 space-y-1.5">
            {day.parts.map((p) => (
              <li key={p.part} className="flex gap-2">
                <span className={`shrink-0 font-semibold ${p.done ? 'text-[#E0479E]' : 'text-stone-400'}`}>
                  Part {p.part} {p.done ? `done · +${p.points}` : 'missed'}
                </span>
                <span>{p.title}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>
          <span className="font-bold text-[#2C2623]">{day.day} December: </span>
          {day.title}
        </p>
      )}
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <section className="rounded-3xl border border-black/[0.07] bg-transparent p-5">{children}</section>;
}

function PrimaryButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mt-5 w-full rounded-full bg-[#FE6CC5] py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#E02885] disabled:opacity-60 transition-colors"
    >
      {children}
    </button>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3 text-sm leading-relaxed text-stone-600">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFF0F7] text-[11px] font-bold text-[#E0479E]">
        {n}
      </span>
      <span>{children}</span>
    </li>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <p className="text-xl font-bold text-[#2C2623]">{value}</p>
      <p className="text-[11px] text-stone-500">{label}</p>
    </div>
  );
}

function Legend({ dot, label }: { dot: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block h-2.5 w-2.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

function HowItWorks({ data }: { data: ChallengeData }) {
  const [open, setOpen] = useState(false);
  const c = data.challenge;
  return (
    <section className="rounded-3xl border border-black/[0.07] bg-transparent">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
      >
        <span className="text-[15px] font-bold text-[#2C2623]">How it works</span>
        <ChevronDown className={`w-4 h-4 text-stone-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ol className="space-y-3 px-5 pb-5">
          <Step n={1}>A new task opens at midnight every day from 1st to 25th December, and we'll remind you each morning.</Step>
          <Step n={2}>
            Do the task, then tap Mark as done and your points are added straight away. Often we'll notice on our own
            and cheer you on before you even tap.
          </Step>
          <Step n={3}>Some days have three parts. Each part has its own button and its own points, so do one, two or all three. Part 1 opens at midnight, Part 2 at 12pm and Part 3 at 6pm, and each stays open until the day ends. Every part needs its own post, made with that part's button.</Step>
          <Step n={4}>Always start the day's task from the button on this page. Only what you do from there counts, and only on its own day. Missed one? No stress, just pick up again tomorrow.</Step>
          <Step n={5}>
            Invite friends to Ease & Bloom and add them on this page. You get {c.invitePoints} points for each of your
            first {c.inviteFullPointsFor} friends, then {c.inviteExtraPoints} point for every friend after that. Your
            friend just needs to be new to Ease & Bloom. She doesn't have to take part in the challenge.
          </Step>
          <Step n={6}>
            The five Bloomers with the most points win gifts from us. If two of you have the same points, whoever got
            there first wins.
          </Step>
          <Step n={7}>We'll reveal the winners on {c.winnersRevealed}.</Step>
        </ol>
      )}
    </section>
  );
}

function InviteBox({ data, onAdded }: { data: ChallengeData; onAdded: (d: ChallengeData) => void }) {
  const [value, setValue] = useState('');
  const [picked, setPicked] = useState<Match | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const open = data.phase === 'live';

  useEffect(() => {
    const q = value.trim().replace(/^@/, '');
    if (picked || q.length < 2) {
      setMatches([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await apiRequest<{ items: Match[] }>(`/challenge/usernames?q=${encodeURIComponent(q)}`);
        setMatches(res.items || []);
      } catch {
        setMatches([]);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [value, picked]);

  const add = async () => {
    const name = picked?.username || value.trim();
    if (!name) return;
    setError('');
    setSaving(true);
    try {
      const res = await apiRequest<{ name: string; points: number; challenge: ChallengeData }>('/challenge/invites', {
        method: 'POST',
        body: JSON.stringify({ username: name.replace(/^@/, '') }),
      });
      onAdded(res.challenge);
      setValue('');
      setPicked(null);
      setMatches([]);
      toast(`${res.name} added! +${res.points} points`, 'success');
    } catch (err: any) {
      setError(err?.message || "We couldn't add her just now. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <p className="text-[15px] font-bold text-[#2C2623]">Invited a friend?</p>
      {open ? (
        <>
          <p className="mt-0.5 text-xs leading-relaxed text-stone-500">
            If a friend joined Ease & Bloom because of you, add her here for {data.nextInvitePoints} point
            {data.nextInvitePoints === 1 ? '' : 's'}.
          </p>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <input
              value={picked ? `${picked.displayName} (@${picked.username})` : value}
              onChange={(e) => {
                setPicked(null);
                setValue(e.target.value);
                setError('');
              }}
              placeholder="Type her name or username"
              autoCapitalize="none"
              autoCorrect="off"
              className="min-w-0 flex-1 rounded-full border border-black/[0.1] bg-transparent px-4 py-2 text-sm text-stone-700 placeholder:text-stone-400 focus:border-[#FE6CC5] focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving || (!picked && !value.trim())}
              className="rounded-full bg-[#FE6CC5] px-4 py-2 text-xs font-bold text-white hover:bg-[#E02885] disabled:opacity-50"
            >
              {saving ? 'Adding…' : 'Add'}
            </button>
          </form>
          {matches.length > 0 && (
            <ul className="mt-2 divide-y divide-black/[0.05] overflow-hidden rounded-2xl border border-black/[0.07]">
              {matches.map((m) => (
                <li key={m.username}>
                  <button
                    type="button"
                    onClick={() => {
                      setPicked(m);
                      setMatches([]);
                      setError('');
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-[#FFF0F7]"
                  >
                    <Avatar url={m.avatarUrl} name={m.displayName} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-[#2C2623]">{m.displayName}</span>
                      <span className="block truncate text-xs text-stone-400">@{m.username}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && <p className="mt-2 text-xs leading-relaxed text-[#B5176F]">{error}</p>}
        </>
      ) : (
        <p className="mt-0.5 text-xs text-stone-500">
          {data.phase === 'before' ? 'You can add friends from 1st December.' : 'Adding friends is now closed.'}
        </p>
      )}

      {data.invites.length > 0 && (
        <ul className="mt-4 space-y-2 border-t border-black/[0.06] pt-3">
          {data.invites.map((f) => (
            <li key={f.userId} className="flex items-center gap-2.5">
              <Avatar url={f.avatarUrl} name={f.displayName} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-[#2C2623]">{f.displayName}</span>
                {f.username && <span className="block truncate text-xs text-stone-400">@{f.username}</span>}
              </span>
              <span className="text-xs text-stone-500">+{f.points} points</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Avatar({ url, name }: { url: string | null; name: string }) {
  return (
    <span className="w-8 h-8 shrink-0 overflow-hidden rounded-full bg-[#FFF0F7] flex items-center justify-center text-xs font-bold text-[#B5176F]">
      {url ? <img src={url} alt="" className="w-full h-full object-cover" /> : name.charAt(0)}
    </span>
  );
}
