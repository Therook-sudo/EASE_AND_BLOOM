'use client';

import React, { useState, useEffect } from 'react';
import { Compass, Shield, MessageCircle, User, Plus, CheckCircle2, Sparkles, Filter, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '../lib/auth-store';
import { Post, CommunityNote } from '../lib/types';
import { apiRequest } from '../lib/api';
import AuthModal from '../components/auth/AuthModal';
import SoftGateQuizModal from '../components/auth/SoftGateQuizModal';
import ProfileModal from '../components/auth/ProfileModal';
import CreatePostModal from '../components/feed/CreatePostModal';
import PostCard from '../components/feed/PostCard';
import AdminModHubModal from '../components/moderation/AdminModHubModal';
import ProposeNoteModal from '../components/notes/ProposeNoteModal';
import NoteRatingModal from '../components/notes/NoteRatingModal';
import ReviewQueueModal from '../components/notes/ReviewQueueModal';
import { DiscussionThreadModal } from '../components/feed/DiscussionThreadModal';
import { DirectMessagesModal } from '../components/dms/DirectMessagesModal';
import { ReportContentModal, BlockSisterModal } from '../components/modals/SafetyModals';
import Link from 'next/link';

export default function HomeFeed() {
  const { user, isAuthenticated, openAuthModal, openQuizModal, openProfileModal, initialize } = useAuthStore();
  
  const [activeTab, setActiveTab] = useState('all');
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [isModHubOpen, setIsModHubOpen] = useState(false);
  const [proposePost, setProposePost] = useState<Post | null>(null);
  const [rateNote, setRateNote] = useState<CommunityNote | null>(null);
  const [isReviewQueueOpen, setIsReviewQueueOpen] = useState(false);
  const [activeThreadPost, setActiveThreadPost] = useState<Post | null>(null);
  const [isDMsOpen, setIsDMsOpen] = useState(false);
  const [dmRecipientId, setDmRecipientId] = useState<string | null>(null);
  const [reportPost, setReportPost] = useState<Post | null>(null);
  const [blockSister, setBlockSister] = useState<{ id: string; name: string } | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    initialize();
    loadFeed(activeTab);
  }, [initialize, activeTab]);

  const topics = [
    { id: 'all', label: 'All Sanctuary' },
    { id: 'MentalHealth', label: '#MentalHealth' },
    { id: 'PCOS-Fertility', label: '#PCOS & Fertility' },
    { id: 'SelfCare', label: '#SelfCare' },
    { id: 'Motherhood', label: '#Motherhood' },
    { id: 'AskTheCommunity', label: '#AskTheCommunity' },
    { id: 'GriefAndLoss', label: '#GriefAndLoss' },
  ];

  const seedPosts: Post[] = [
    {
      id: 'post-seed-1',
      content: "Today I finally opened up about my PCOS journey with my family. It felt terrifying to be so honest about my body and fertility fears, but shedding that silence was liberating. Thank you to everyone here who shared advice last month! 🌸 #PCOS #SelfCare #Wellness",
      isAnonymous: false,
      author: {
        displayName: 'Sarah Johnson',
        username: 'sarah_j',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face',
        isAnonymous: false,
        quizVerified: true,
      },
      tags: [
        { id: 't1', name: 'PCOS', slug: 'pcos' },
        { id: 't2', name: 'SelfCare', slug: 'selfcare' },
      ],
      mediaUrls: [
        'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=800&auto=format&fit=crop&q=80',
      ],
      communityNotes: [
        {
          id: 'note-1',
          postId: 'post-seed-1',
          summary: 'PCOS affects 1 in 10 women globally. Lifestyle modifications, gentle movement, and personalized medical guidance can significantly support hormonal balance.',
          sourceUrl: 'https://www.who.int/news-room/fact-sheets/detail/polycystic-ovary-syndrome',
          classification: 'HELPFUL_CLARIFICATION',
          status: 'CURRENTLY_RATED_HELPFUL',
          helpfulScore: 96,
          helpfulPercentage: 96,
          somewhatPercentage: 4,
          notHelpfulPercentage: 0,
          totalRatings: 25,
          helpfulCount: 24,
          somewhatCount: 1,
          notHelpfulCount: 0,
          userRating: null,
          userReasons: [],
          createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
        },
      ],
      likesCount: 38,
      hugsCount: 22,
      commentsCount: 14,
      bookmarksCount: 9,
      hasLiked: false,
      hasSentHug: false,
      createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    },
    {
      id: 'post-seed-4',
      content: "Gentle herbal teas for endo flares? Looking for comforting blends that don't upset sensitive digestion. Chamomile with ginger has been okay, but open to your rituals! 🍵\n\nAlso someone in our chat claimed taking high-dose magnesium completely cures PCOS ovarian cysts in 3 weeks and balances hormones permanently. Is this true?",
      isAnonymous: false,
      author: {
        displayName: 'Amina',
        username: 'aminawellness',
        avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&h=150&fit=crop&crop=face',
        isAnonymous: false,
        quizVerified: true,
        role: 'Certified Herbalist',
      },
      tags: [
        { id: 't7', name: 'AskTheCommunity', slug: 'askthecommunity' },
        { id: 't8', name: 'PCOS-Fertility', slug: 'pcos-fertility' },
        { id: 't9', name: 'SelfCare', slug: 'selfcare' },
      ],
      mediaUrls: [
        'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=800&auto=format&fit=crop&q=80',
      ],
      communityNotes: [
        {
          id: 'note-amina-1',
          postId: 'post-seed-4',
          summary: 'Magnesium gently supports restorative sleep, muscle tension, and cellular insulin sensitivity, but comprehensive clinical evidence confirms it does not cure PCOS or dissolve ovarian cysts. Established medical guidelines emphasize multifaceted endocrine care, balanced nutrition, and lifestyle medicine. Always chat with your endocrinologist or primary care physician before introducing high-dose supplementation (>350mg elemental daily).',
          sourceUrl: 'https://www.mayoclinic.org/diseases-conditions/pcos/symptoms-causes/syc-20353439',
          classification: 'MISLEADING_MEDICAL_CLAIM',
          status: 'CURRENTLY_RATED_HELPFUL',
          helpfulScore: 94,
          helpfulPercentage: 94,
          somewhatPercentage: 6,
          notHelpfulPercentage: 0,
          totalRatings: 48,
          helpfulCount: 45,
          somewhatCount: 3,
          notHelpfulCount: 0,
          userRating: 'HELPFUL',
          userReasons: ['Cites credible sources', 'Clear & gentle tone'],
          createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
        },
      ],
      likesCount: 45,
      hugsCount: 62,
      commentsCount: 32,
      bookmarksCount: 19,
      hasLiked: false,
      hasSentHug: false,
      createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    },
    {
      id: 'post-seed-2',
      content: "Has anyone tried natural cycle tracking & acupuncture for managing intense ovulation mood swings? Looking for gentle, natural ways to cope without feeling crazy. #PCOS-Fertility #MentalHealth",
      isAnonymous: true,
      author: {
        displayName: 'Anonymous Sister',
        username: 'anonymous',
        avatarUrl: null,
        isAnonymous: true,
        quizVerified: true,
      },
      tags: [
        { id: 't3', name: 'PCOS-Fertility', slug: 'pcos-fertility' },
        { id: 't4', name: 'MentalHealth', slug: 'mentalhealth' },
      ],
      mediaUrls: [],
      poll: {
        id: 'poll-seed-1',
        question: 'Which holistic practice has helped your hormonal mood swings most?',
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        totalVotes: 42,
        hasEnded: false,
        options: [
          { id: 'opt-1', optionText: 'Seed cycling & clean nutrition', votesCount: 18, percentage: 43 },
          { id: 'opt-2', optionText: 'Acupuncture & herbs', votesCount: 12, percentage: 29 },
          { id: 'opt-3', optionText: 'Somatic breathwork & yoga', votesCount: 10, percentage: 24 },
          { id: 'opt-4', optionText: 'None worked yet (seeking tips)', votesCount: 2, percentage: 4 },
        ],
      },
      likesCount: 29,
      hugsCount: 31,
      commentsCount: 18,
      bookmarksCount: 12,
      hasLiked: false,
      hasSentHug: false,
      createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    },
    {
      id: 'post-seed-3',
      content: "It has been 6 months since our miscarriage, and today was supposed to be my due date. The quiet grief hits in unexpected waves. Holding space for any sister walking through this silent heartbreak today. 🕊️",
      isAnonymous: true,
      contentWarning: 'PREGNANCY_LOSS',
      author: {
        displayName: 'Anonymous Sister',
        username: 'anonymous',
        avatarUrl: null,
        isAnonymous: true,
        quizVerified: true,
      },
      tags: [
        { id: 't5', name: 'GriefAndLoss', slug: 'griefandloss' },
        { id: 't6', name: 'Motherhood', slug: 'motherhood' },
      ],
      mediaUrls: [],
      likesCount: 54,
      hugsCount: 88,
      commentsCount: 32,
      bookmarksCount: 7,
      hasLiked: false,
      hasSentHug: false,
      createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    },
  ];

  const loadFeed = async (tag: string) => {
    setLoading(true);
    try {
      const endpoint = tag === 'all' ? '/posts' : `/posts?tag=${tag}`;
      const res = await apiRequest<{ items: Post[] }>(endpoint);
      if (res.items && res.items.length > 0) {
        setPosts(res.items);
      } else {
        const filtered = tag === 'all'
          ? seedPosts
          : seedPosts.filter((p) => p.tags.some((t) => t.name.toLowerCase() === tag.toLowerCase()));
        setPosts(filtered);
      }
    } catch {
      const filtered = tag === 'all'
        ? seedPosts
        : seedPosts.filter((p) => p.tags.some((t) => t.name.toLowerCase() === tag.toLowerCase()));
      setPosts(filtered);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDMs = (recipientId?: string) => {
    if (!isAuthenticated) {
      openAuthModal('register');
      return;
    }
    if (!user?.quizVerified) {
      openQuizModal();
      return;
    }
    setDmRecipientId(recipientId || null);
    setIsDMsOpen(true);
  };

  const handleComposeClick = () => {
    if (!isAuthenticated) {
      openAuthModal('register');
      return;
    }
    if (!user?.quizVerified) {
      openQuizModal();
      return;
    }
    setIsComposeOpen(true);
  };

  const handlePostCreated = (newPost: Post) => {
    setPosts([newPost, ...posts]);
  };

  const handleNoteProposed = (newNote: CommunityNote) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id === newNote.postId) {
          return {
            ...p,
            communityNotes: [...(p.communityNotes || []), newNote],
          };
        }
        return p;
      })
    );
  };

  const handleRatingSubmitted = (updatedNote: CommunityNote) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.communityNotes && p.communityNotes.some((n) => n.id === updatedNote.id)) {
          return {
            ...p,
            communityNotes: p.communityNotes.map((n) =>
              n.id === updatedNote.id ? updatedNote : n
            ),
          };
        }
        return p;
      })
    );
  };

  return (
    <div className="flex justify-center min-h-screen pb-20 md:pb-0">
      {/* Modals */}
      <AuthModal />
      <SoftGateQuizModal />
      <ProfileModal />
      <CreatePostModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onPostCreated={handlePostCreated}
      />
      <AdminModHubModal
        isOpen={isModHubOpen}
        onClose={() => setIsModHubOpen(false)}
      />
      <ProposeNoteModal
        isOpen={Boolean(proposePost)}
        onClose={() => setProposePost(null)}
        post={proposePost}
        onNoteProposed={handleNoteProposed}
      />
      <NoteRatingModal
        isOpen={Boolean(rateNote)}
        onClose={() => setRateNote(null)}
        note={rateNote}
        onRatingSubmitted={handleRatingSubmitted}
      />
      <ReviewQueueModal
        isOpen={isReviewQueueOpen}
        onClose={() => setIsReviewQueueOpen(false)}
        onOpenRating={(n) => setRateNote(n)}
      />
      <DiscussionThreadModal
        post={activeThreadPost}
        isOpen={Boolean(activeThreadPost)}
        onClose={() => setActiveThreadPost(null)}
        onPostUpdated={(updated) => {
          setActiveThreadPost(updated);
          setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        }}
        onOpenNotesQueue={() => setIsReviewQueueOpen(true)}
      />
      <DirectMessagesModal
        isOpen={isDMsOpen}
        onClose={() => {
          setIsDMsOpen(false);
          setDmRecipientId(null);
        }}
        initialRecipientId={dmRecipientId}
      />
      <ReportContentModal
        isOpen={Boolean(reportPost)}
        onClose={() => setReportPost(null)}
        postId={reportPost?.id}
        authorDisplayName={reportPost?.author.displayName}
      />
      <BlockSisterModal
        isOpen={Boolean(blockSister)}
        onClose={() => setBlockSister(null)}
        targetUserId={blockSister?.id}
        targetDisplayName={blockSister?.name}
        onBlocked={() => {
          if (blockSister) {
            setPosts((prev) => prev.filter((p) => p.author.id !== blockSister.id));
          }
        }}
      />
      
      {/* Main Container */}
      <main className="w-full max-w-2xl border-x border-stone-200 dark:border-bloom-darkBorder min-h-screen bg-bloom-bg dark:bg-bloom-dark">
        
        {/* Sticky Header */}
        <header className="sticky top-0 z-30 backdrop-blur-md bg-bloom-bg/95 dark:bg-bloom-dark/95 border-b border-[#EBE5DF] px-4 py-2.5 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group">
            {/* Real Branded Logo */}
            <img
              src="/logo/logo-colored.svg"
              alt="Ease & Bloom"
              className="h-8 sm:h-9 w-auto object-contain dark:hidden transition-transform group-hover:scale-[1.02]"
            />
            <img
              src="/logo/logo-white.svg"
              alt="Ease & Bloom"
              className="h-8 sm:h-9 w-auto object-contain hidden dark:block transition-transform group-hover:scale-[1.02]"
            />
          </Link>

          <div className="flex items-center gap-2">
            {isAuthenticated && user ? (
              <>
                {/* Direct Messages Button */}
                <button
                  onClick={() => handleOpenDMs()}
                  title="1-on-1 Sanctuary Direct Messages"
                  className="p-2 sm:px-3 sm:py-1.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors border border-[#EBE5DF] flex items-center gap-1.5 text-xs font-semibold"
                >
                  <MessageCircle className="w-4 h-4 text-[#FE6CC5]" />
                  <span className="hidden md:inline">Messages</span>
                </button>

                {/* Sisterhood Strawpoll Queue Button */}
                <button
                  onClick={() => setIsReviewQueueOpen(true)}
                  title="Sisterhood Strawpoll Fact-Checking Queue"
                  className="p-2 sm:px-3 sm:py-1.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors border border-[#EBE5DF] flex items-center gap-1.5 text-xs font-semibold"
                >
                  <ShieldCheck className="w-4 h-4 text-[#5B103F] dark:text-[#FE6CC5]" />
                  <span className="hidden md:inline">Strawpolls</span>
                </button>

                {/* Moderator / Crisis Hub Trigger Button */}
                <button
                  onClick={() => setIsModHubOpen(true)}
                  title="Moderator & Crisis Care Hub"
                  className="p-2 sm:px-3 sm:py-1.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 transition-colors border border-rose-200 dark:border-rose-900 flex items-center gap-1.5 text-xs font-semibold"
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span className="hidden md:inline">Safety</span>
                </button>

                {/* Member Profile Pill */}
                <button
                  onClick={openProfileModal}
                  className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-bloom-blush dark:bg-bloom-darkCard border border-[#EBE5DF] hover:border-[#FE6CC5] transition-all"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#FE6CC5] to-[#5B103F] text-white flex items-center justify-center text-xs font-bold shadow-sm overflow-hidden">
                    {user.profile?.avatarUrl ? (
                      <img src={user.profile.avatarUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      user.profile?.displayName ? user.profile.displayName.charAt(0).toUpperCase() : '🌸'
                    )}
                  </div>
                  <span className="text-xs font-medium text-stone-800 dark:text-stone-200 max-w-[100px] truncate hidden sm:inline">
                    {user.profile?.displayName}
                  </span>
                  {user.quizVerified && <CheckCircle2 className="w-3.5 h-3.5 text-[#FE6CC5]" />}
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => openAuthModal('login')}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-[#5B103F] dark:text-bloom-blush hover:bg-stone-100 dark:hover:bg-bloom-darkCard transition-colors"
                >
                  Sign In
                </button>
                <button
                  onClick={() => openAuthModal('register')}
                  className="px-4 py-2 rounded-full text-xs font-semibold bg-[#FE6CC5] hover:bg-[#E02885] text-white shadow-sm shadow-rose-200/50 hover:shadow-md transition-all active:scale-[0.98]"
                >
                  Join Sanctuary
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Soft-Gate Alert Banner (if unverified) */}
        {isAuthenticated && user && !user.quizVerified && (
          <div className="p-3 bg-rose-50/70 border-b border-rose-100 flex items-center justify-between text-xs text-[#5B103F]">
            <div className="flex items-center gap-2">
              <span className="text-base">🌸</span>
              <span>Take the 1-minute welcome quiz to unlock full sanctuary posting!</span>
            </div>
            <button
              onClick={openQuizModal}
              className="px-3 py-1 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] text-white font-semibold text-[11px] shadow-sm transition-colors whitespace-nowrap ml-2"
            >
              Take Quiz
            </button>
          </div>
        )}

        {/* Topic Filter Pills */}
        <div className="flex items-center gap-2 px-4 py-3 overflow-x-auto no-scrollbar border-b border-stone-200/60 dark:border-bloom-darkBorder/60">
          {topics.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                activeTab === t.id
                  ? 'bg-[#5B103F] text-white shadow-sm'
                  : 'bg-bloom-blush dark:bg-bloom-darkCard text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Quick Post Prompt Bar */}
        <div
          onClick={handleComposeClick}
          className="p-4 border-b border-stone-200/70 dark:border-bloom-darkBorder/70 flex items-center gap-3 cursor-pointer hover:bg-stone-50/50 dark:hover:bg-bloom-darkCard/30 transition-colors"
        >
          <div className="w-9 h-9 rounded-full bg-bloom-blush dark:bg-stone-800 flex items-center justify-center overflow-hidden border border-[#EBE5DF]">
            {user?.profile?.avatarUrl ? (
              <img src={user.profile.avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <img src="/logo/logo-flower.svg" alt="Ease & Bloom" className="w-6 h-6 object-contain" />
            )}
          </div>
          <div className="flex-1 px-4 py-2.5 rounded-full bg-stone-100 dark:bg-stone-800/80 text-xs text-bloom-muted">
            Share what's on your heart, ask sisters, or create a poll...
          </div>
        </div>

        {/* Feed Posts */}
        <div>
          {loading ? (
            <div className="py-16 text-center text-xs text-bloom-muted">
              Loading sanctuary discussions...
            </div>
          ) : posts.length === 0 ? (
            <div className="py-16 text-center text-xs text-bloom-muted">
              No discussions yet in this topic. Be the first sister to share!
            </div>
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onPostUpdated={(updated) => {
                  setPosts(posts.map((p) => (p.id === updated.id ? updated : p)));
                }}
                onOpenProposeNote={(p) => setProposePost(p)}
                onOpenRateNote={(n) => setRateNote(n)}
                onOpenThread={(p) => setActiveThreadPost(p)}
                onOpenDirectMessage={(rId) => handleOpenDMs(rId)}
                onOpenReport={(p) => setReportPost(p)}
              />
            ))
          )}
        </div>
        {/* Sanctuary Community Footer */}
        <footer className="p-6 border-t border-[#EBE5DF] bg-stone-50/70 text-center space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-stone-500">
            <Link href="/guidelines" className="hover:text-[#5B103F] hover:underline font-medium">
              Community Guidelines
            </Link>
            <span>·</span>
            <Link href="/terms" className="hover:text-[#5B103F] hover:underline font-medium">
              Terms of Service
            </Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-[#5B103F] hover:underline font-medium">
              Privacy Policy & 60-Day Pruning
            </Link>
          </div>
          <p className="text-[11px] text-stone-400 flex items-center justify-center gap-1.5">
            <img src="/logo/logo-flower.svg" alt="" className="w-3.5 h-3.5 inline-block" />
            <span>Ease & Bloom Sanctuary · A mindful, low-noise community for women.</span>
          </p>
        </footer>
      </main>

      {/* Floating Compose Button */}
      <button
        onClick={handleComposeClick}
        className="fixed bottom-6 right-6 md:bottom-8 md:right-8 w-14 h-14 rounded-full bg-gradient-to-br from-[#FE6CC5] to-[#E02885] text-white flex items-center justify-center shadow-lg shadow-rose-300/40 hover:opacity-95 transition-all active:scale-95 z-40"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-bloom-bg/95 dark:bg-bloom-dark/95 backdrop-blur-md border-t border-stone-200 dark:border-bloom-darkBorder flex items-center justify-around py-2.5 md:hidden">
        <button className="flex flex-col items-center gap-0.5 text-bloom-wine dark:text-bloom-blush">
          <Compass className="w-5 h-5" />
          <span className="text-[10px] font-medium">Feed</span>
        </button>
        <button
          onClick={() => setIsModHubOpen(true)}
          className="flex flex-col items-center gap-0.5 text-rose-500 hover:text-rose-700 transition-colors"
        >
          <Shield className="w-5 h-5" />
          <span className="text-[10px] font-medium">Safety Hub</span>
        </button>
        <button
          onClick={() => handleOpenDMs()}
          className="flex flex-col items-center gap-0.5 text-bloom-muted hover:text-bloom-wine dark:hover:text-bloom-blush transition-colors"
        >
          <MessageCircle className="w-5 h-5" />
          <span className="text-[10px] font-medium">Messages</span>
        </button>
        <button
          onClick={isAuthenticated ? openProfileModal : () => openAuthModal('login')}
          className="flex flex-col items-center gap-0.5 text-bloom-muted hover:text-bloom-wine dark:hover:text-bloom-blush transition-colors"
        >
          <User className="w-5 h-5" />
          <span className="text-[10px] font-medium">{isAuthenticated ? 'Profile' : 'Sign In'}</span>
        </button>
      </nav>
    </div>
  );
}
