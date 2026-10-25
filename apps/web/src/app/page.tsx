'use client';

import React, { useState, useEffect } from 'react';
import {
  Bell,
  Pencil,
  Home as HomeIcon,
  Compass,
  Plus,
  MessageCircle,
  User as UserIcon,
  Settings as SettingsIcon,
} from 'lucide-react';
import { useAuthStore } from '../lib/auth-store';
import { Post, CommunityNote } from '../lib/types';
import { apiRequest } from '../lib/api';
import AuthModal from '../components/auth/AuthModal';
import SoftGateQuizModal from '../components/auth/SoftGateQuizModal';
import ProfileModal from '../components/auth/ProfileModal';
import CreatePostModal from '../components/feed/CreatePostModal';
import PostCard from '../components/feed/PostCard';
import ProposeNoteModal from '../components/notes/ProposeNoteModal';
import NoteRatingModal from '../components/notes/NoteRatingModal';
import ReviewQueueModal from '../components/notes/ReviewQueueModal';
import { DiscussionThreadModal } from '../components/feed/DiscussionThreadModal';
import { DirectMessagesModal } from '../components/dms/DirectMessagesModal';
import { AccountSettingsModal } from '../components/settings/AccountSettingsModal';
import { ReportContentModal, BlockSisterModal } from '../components/modals/SafetyModals';
import { BrandLogo } from '../components/brand/BrandLogo';
import Link from 'next/link';

export default function HomeFeed() {
  const { user, isAuthenticated, openAuthModal, openProfileModal, initialize, logout } =
    useAuthStore();

  const [activeTab, setActiveTab] = useState('MentalHealth');
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [proposePost, setProposePost] = useState<Post | null>(null);
  const [rateNote, setRateNote] = useState<CommunityNote | null>(null);
  const [isReviewQueueOpen, setIsReviewQueueOpen] = useState(false);
  const [activeThreadPost, setActiveThreadPost] = useState<Post | null>(null);
  const [isDMsOpen, setIsDMsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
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
    { id: 'MentalHealth', label: '#MentalHealth' },
    { id: 'PhysicalHealth', label: '#PhysicalHealth' },
    { id: 'Wellness', label: '#Wellness' },
    { id: 'Motherhood', label: '#Motherhood' },
    { id: 'PCOS-Fertility', label: '#PCOS & Fertility' },
    { id: 'SelfCare', label: '#SelfCare' },
    { id: 'AskTheCommunity', label: '#AskTheCommunity' },
  ];

  // Seed posts strictly matching the Figma feed
  const seedPosts: Post[] = [
    {
      id: 'figma-post-maya-1',
      content:
        '5 weeks postpartum and I finally slept 4 hours straight! Did anyone else get a second wind around month 2?',
      isAnonymous: false,
      author: {
        id: 'maya-author-1',
        displayName: 'Maya',
        username: 'mayablooms',
        avatarUrl:
          'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop&crop=face',
        isAnonymous: false,
        quizVerified: true,
      },
      tags: [
        { id: 't-mh', name: 'Motherhood', slug: 'motherhood' },
        { id: 't-pc', name: 'PostpartumCare', slug: 'postpartumcare' },
      ],
      mediaUrls: [],
      likesCount: 24,
      commentsCount: 14,
      sharesCount: 6,
      hugsCount: 18,
      bookmarksCount: 5,
      hasLiked: false,
      hasSentHug: false,
      createdAt: new Date(Date.now() - 2 * 3600000).toISOString(),
    },
    {
      id: 'figma-post-amina-1',
      content:
        "Any teas that help with endo flares?\n\nI need something soothing that won't upset my stomach. Chamomile and ginger has been okay so far. What works for you? 🍵",
      isAnonymous: false,
      author: {
        id: 'amina-author-1',
        displayName: 'Amina',
        username: 'aminawellness',
        avatarUrl:
          'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=150&h=150&fit=crop&crop=face',
        isAnonymous: false,
        quizVerified: true,
        isVerified: true,
      },
      tags: [{ id: 't-ask', name: 'AskTheCommunity', slug: 'askthecommunity' }],
      mediaUrls: [
        'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=800&auto=format&fit=crop&q=80',
      ],
      likesCount: 24,
      commentsCount: 14,
      sharesCount: 6,
      hugsCount: 29,
      bookmarksCount: 8,
      hasLiked: false,
      hasSentHug: false,
      createdAt: new Date(Date.now() - 4 * 3600000).toISOString(),
    },
    {
      id: 'figma-post-sarah-poll',
      content: 'How do you wind down after a really draining day?\n\nNo right or wrong answers. Just share what helps you.',
      isAnonymous: false,
      author: {
        id: 'sarah-author-1',
        displayName: 'Sarah',
        username: 'sarahgrows',
        avatarUrl:
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face',
        isAnonymous: false,
        quizVerified: true,
      },
      tags: [{ id: 't-well', name: 'Wellness', slug: 'wellness' }],
      mediaUrls: [],
      poll: {
        id: 'poll-winddown',
        question: 'How do you wind down after a hard day?',
        expiresAt: new Date(Date.now() + 18 * 3600000).toISOString(),
        totalVotes: 128,
        hasEnded: false,
        options: [
          { id: 'opt-w1', optionText: 'Warm bath & magnesium oil', votesCount: 74, percentage: 58 },
          { id: 'opt-w2', optionText: 'Reading with my phone off', votesCount: 35, percentage: 27 },
          { id: 'opt-w3', optionText: 'Stretching and deep breaths', votesCount: 19, percentage: 15 },
        ],
      },
      likesCount: 24,
      commentsCount: 14,
      sharesCount: 6,
      hugsCount: 15,
      bookmarksCount: 4,
      hasLiked: false,
      hasSentHug: false,
      createdAt: new Date(Date.now() - 6 * 3600000).toISOString(),
    },
    {
      id: 'figma-post-maya-note',
      content:
        'Ladies, stop spending money on doctors! Taking magnesium glycinate cures PCOS cysts in 3 weeks, trust me 🌿',
      isAnonymous: false,
      author: {
        id: 'maya-author-1',
        displayName: 'Maya',
        username: 'mayablooms',
        avatarUrl:
          'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop&crop=face',
        isAnonymous: false,
        quizVerified: true,
      },
      tags: [
        { id: 't-pcos', name: 'PCOS', slug: 'pcos' },
        { id: 't-hh', name: 'HolisticHealing', slug: 'holistichealing' },
      ],
      mediaUrls: [],
      communityNotes: [
        {
          id: 'note-magnesium',
          postId: 'figma-post-maya-note',
          summary:
            'Magnesium can help with sleep and stress, but it does not cure PCOS or dissolve cysts. Talk to your doctor before taking high doses.',
          sourceUrl: 'https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/',
          classification: 'MISLEADING_MEDICAL_CLAIM',
          status: 'CURRENTLY_RATED_HELPFUL',
          helpfulScore: 94,
          helpfulPercentage: 94,
          somewhatPercentage: 6,
          notHelpfulPercentage: 0,
          totalRatings: 32,
          helpfulCount: 30,
          somewhatCount: 2,
          notHelpfulCount: 0,
          userRating: null,
          userReasons: ['Evidence-based', 'Kind tone'],
          createdAt: new Date(Date.now() - 3600000).toISOString(),
        },
      ],
      likesCount: 24,
      commentsCount: 14,
      sharesCount: 6,
      hugsCount: 9,
      bookmarksCount: 2,
      hasLiked: false,
      hasSentHug: false,
      createdAt: new Date(Date.now() - 3600000).toISOString(),
    },
    {
      id: 'figma-post-anonymous-loss',
      content:
        "I miscarried at 10 weeks and I haven't told my family yet. The silence is the hardest part. If you've been here, how did you cope? Sending love to anyone going through this today. 💛",
      isAnonymous: true,
      contentWarning: 'PREGNANCY_LOSS',
      author: {
        id: 'anon-author',
        displayName: 'Anonymous',
        username: 'anonymous',
        avatarUrl: null,
        isAnonymous: true,
        quizVerified: true,
      },
      tags: [
        { id: 't-mother', name: 'Motherhood', slug: 'motherhood' },
        { id: 't-ploss', name: 'PregnancyLoss', slug: 'pregnancyloss' },
      ],
      mediaUrls: [
        'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?w=800&auto=format&fit=crop&q=80',
      ],
      likesCount: 24,
      commentsCount: 14,
      sharesCount: 6,
      hugsCount: 42,
      bookmarksCount: 11,
      hasLiked: false,
      hasSentHug: false,
      createdAt: new Date(Date.now() - 4 * 3600000).toISOString(),
    },
  ];

  const loadFeed = async (tag: string) => {
    setLoading(true);
    try {
      const endpoint = tag === 'MentalHealth' ? '/posts' : `/posts?tag=${tag}`;
      const res = await apiRequest<{ items: Post[] }>(endpoint);
      if (res.items && res.items.length > 0) {
        setPosts(res.items);
      } else {
        setPosts(seedPosts);
      }
    } catch {
      setPosts(seedPosts);
    } finally {
      setLoading(false);
    }
  };

  const handleComposeClick = () => {
    if (!isAuthenticated) {
      openAuthModal('register');
      return;
    }
    setIsComposeOpen(true);
  };

  const handleOpenDMs = (recipientId?: string) => {
    if (!isAuthenticated) {
      openAuthModal('register');
      return;
    }
    setDmRecipientId(recipientId || null);
    setIsDMsOpen(true);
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
    <div className="min-h-screen bg-[#FAF7F5] flex flex-col justify-between">
      {/* Modals Suite */}
      <AuthModal />
      <SoftGateQuizModal />
      <ProfileModal />
      <AccountSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSignOut={logout}
      />
      <CreatePostModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onPostCreated={handlePostCreated}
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

      {/* Main Sanctuary Wrapper */}
      <div className="w-full max-w-lg mx-auto bg-white min-h-screen border-x border-[#EBE5DF] flex flex-col shadow-sm pb-24">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#EBE5DF] px-4 py-3 flex items-center justify-between">
          <BrandLogo size="sm" />

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => alert('All caught up! No new notifications right now.')}
              className="p-2 text-stone-600 hover:text-[#5B103F] hover:bg-[#FAF7F5] rounded-full transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5 text-stone-700" />
            </button>

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="p-2 text-stone-600 hover:text-[#5B103F] hover:bg-[#FAF7F5] rounded-full transition-colors"
                aria-label="Account Settings"
              >
                <SettingsIcon className="w-5 h-5 text-stone-700" />
              </button>
            )}
          </div>
        </header>

        {/* Heading: Your Feed */}
        <div className="px-5 pt-4 pb-2">
          <h1 className="font-serif text-2xl font-bold text-[#2C2623] tracking-tight">
            Your feed
          </h1>
        </div>

        {/* Topic Filter Pills */}
        <div className="flex items-center space-x-2 px-5 py-2 overflow-x-auto no-scrollbar">
          {topics.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                  active
                    ? 'bg-[#FE6CC5] text-white font-bold shadow-sm'
                    : 'bg-[#FAF5F0] text-stone-700 hover:bg-[#F2ECE6] border border-[#EBE5DF]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Quick Compose Bar */}
        <div className="px-5 py-3">
          <div
            onClick={handleComposeClick}
            className="w-full bg-[#FAF5F0] hover:bg-[#F2ECE6] border border-[#EBE5DF] rounded-full px-4 py-2.5 flex items-center justify-between cursor-pointer transition-colors shadow-sm"
          >
            <span className="text-xs text-stone-400">
              What&apos;s on your mind today?
            </span>
            <Pencil className="w-4 h-4 text-stone-400" />
          </div>
        </div>

        {/* Feed Posts */}
        <div className="px-4 py-2 space-y-4">
          {loading ? (
            <div className="py-16 text-center text-xs text-stone-400">
              Loading sanctuary discussions...
            </div>
          ) : posts.length === 0 ? (
            <div className="py-16 text-center text-xs text-stone-400">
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
                onOpenBlock={(id, name) => setBlockSister({ id, name })}
              />
            ))
          )}
        </div>

        {/* Footer Links */}
        <footer className="mt-8 pt-6 pb-4 border-t border-[#EBE5DF] text-center space-y-2 px-4">
          <div className="flex items-center justify-center space-x-3 text-xs text-stone-500 font-medium">
            <Link href="/guidelines" className="hover:text-[#FE6CC5]">
              Guidelines
            </Link>
            <span>·</span>
            <Link href="/terms" className="hover:text-[#FE6CC5]">
              Terms
            </Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-[#FE6CC5]">
              Privacy
            </Link>
          </div>
          <p className="text-[11px] text-stone-400">
            &copy; 2026 Ease &amp; Bloom. No ads. No algorithm games.
          </p>
        </footer>
      </div>

      {/* Fixed Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EBE5DF]">
        <div className="max-w-lg mx-auto flex items-center justify-around py-2 px-3 relative">
          {/* Home */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('MentalHealth');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex flex-col items-center space-y-1 text-[#FE6CC5]"
          >
            <HomeIcon className="w-5 h-5 stroke-[2.5]" />
            <span className="text-[10px] font-bold">Home</span>
          </button>

          {/* Explore */}
          <button
            type="button"
            onClick={() => setActiveTab('Wellness')}
            className="flex flex-col items-center space-y-1 text-stone-500 hover:text-[#5B103F] transition-colors"
          >
            <Compass className="w-5 h-5" />
            <span className="text-[10px] font-medium">Explore</span>
          </button>

          {/* Floating Center Action Button (+) */}
          <div className="relative -top-5">
            <button
              type="button"
              onClick={handleComposeClick}
              className="w-12 h-12 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] active:scale-95 text-white flex items-center justify-center shadow-lg shadow-[#FE6CC5]/40 transition-all"
              aria-label="Create Post"
            >
              <Plus className="w-6 h-6 stroke-[3]" />
            </button>
          </div>

          {/* Messages */}
          <button
            type="button"
            onClick={() => handleOpenDMs()}
            className="flex flex-col items-center space-y-1 text-stone-500 hover:text-[#5B103F] transition-colors"
          >
            <MessageCircle className="w-5 h-5" />
            <span className="text-[10px] font-medium">Messages</span>
          </button>

          {/* Profile */}
          <button
            type="button"
            onClick={isAuthenticated ? openProfileModal : () => openAuthModal('login')}
            className="flex flex-col items-center space-y-1 text-stone-500 hover:text-[#5B103F] transition-colors"
          >
            <UserIcon className="w-5 h-5" />
            <span className="text-[10px] font-medium">
              {isAuthenticated ? 'Profile' : 'Sign In'}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
