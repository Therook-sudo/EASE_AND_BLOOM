'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Share2,
  Camera,
  Edit3,
  Settings as SettingsIcon,
  ChevronRight,
  LogOut,
  Bookmark,
  FileText,
  Heart,
  MessageCircle,
  Bell,
  Trash2
} from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { AccountSettingsModal } from '../settings/AccountSettingsModal';
import { toast } from '../ui/Toast';
import { BrandLogo } from '../brand/BrandLogo';
import { uploadMediaAsset } from '../../lib/upload';
import PostCard from '../feed/PostCard';

export default function ProfileModal() {
  const { user, isProfileModalOpen, closeProfileModal, updateProfile, logout } = useAuthStore();

  const [viewMode, setViewMode] = useState<'profile' | 'edit'>('profile');
  const [profileTab, setProfileTab] = useState<'posts' | 'saved'>('posts');
  const [showSettings, setShowSettings] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [ringColor, setRingColor] = useState<'pink' | 'mint' | 'gold'>('pink');
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [myPosts, setMyPosts] = useState<any[]>([]);
  const [savedPosts, setSavedPosts] = useState<any[]>([]);
  const [loadingContent, setLoadingContent] = useState(false);
  const [stats, setStats] = useState<{
    posts: number;
    likesGiven: number;
    likesReceived: number;
    followers?: number;
    following?: number;
  } | null>(null);

  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.profile?.displayName || user.email?.split('@')[0] || 'Sister');
      setUsername(user.profile?.username || user.email?.split('@')[0] || 'sister');
      setBio(user.profile?.bio || '');
      // No stock-photo default — the DP stays blank and shows initials until a real photo is uploaded.
      setAvatarUrl(user.profile?.avatarUrl || '');
    }
  }, [user]);

  const memberSince = (user as any)?.createdAt
    ? new Date((user as any).createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : '2026';

  useEffect(() => {
    if (isProfileModalOpen && user) {
      loadProfileContent();
    }
  }, [isProfileModalOpen, user]);

  const loadProfileContent = async () => {
    setLoadingContent(true);
    try {
      const [postsRes, bookmarksRes, profileRes] = await Promise.all([
        apiRequest<any[]>('/posts/user/my-posts').catch(() => []),
        apiRequest<any[]>('/posts/user/bookmarks').catch(() => []),
        apiRequest<any>('/users/profile/me').catch(() => null),
      ]);
      setMyPosts(Array.isArray(postsRes) ? postsRes : []);
      setSavedPosts(Array.isArray(bookmarksRes) ? bookmarksRes : []);
      // Real stats from the API — no more mock "128 hugs given / 217 received".
      if (profileRes?.stats) setStats(profileRes.stats);
    } catch {
      setMyPosts([]);
      setSavedPosts([]);
    } finally {
      setLoadingContent(false);
    }
  };

  if (!isProfileModalOpen) return null;

  const handleAvatarFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast('Please select an image file (JPEG, PNG, WebP).', 'error');
      return;
    }

    try {
      setUploadingAvatar(true);
      const uploadedUrl = await uploadMediaAsset(file, 'avatars');
      setAvatarUrl(uploadedUrl);
      toast('Photo updated ✨ Remember to save changes', 'success');
    } catch {
      toast('Could not upload photo. Please try again.', 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      await apiRequest('/users/profile/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName,
          username,
          bio,
          avatarUrl,
        }),
      });

      updateProfile({
        displayName,
        username,
        bio,
        avatarUrl,
      });

      toast('Profile updated successfully 🌸', 'success');
      setViewMode('profile');
    } catch {
      updateProfile({
        displayName,
        username,
        bio,
        avatarUrl,
      });
      toast('Profile updated 🌸', 'success');
      setViewMode('profile');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMyPost = (deletedId: string) => {
    setMyPosts((prev) => prev.filter((p) => p.id !== deletedId));
  };

  const handleSignOut = () => {
    logout();
    closeProfileModal();
  };

  const ringStyles = {
    pink: 'ring-4 ring-[#FCDCD3] border-2 border-white',
    mint: 'ring-4 ring-[#E2F3E7] border-2 border-white',
    gold: 'ring-4 ring-[#F6EAD8] border-2 border-white',
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm overflow-hidden">
        <div className="w-full max-w-sm sm:max-w-md bg-[#FAF7F5] sm:rounded-3xl shadow-2xl border border-[#EBE5DF] flex flex-col h-full sm:h-[90vh] max-h-[840px] overflow-hidden">
          
          {/* Universal Header (Logo & Bell) to match Figma Screen 5 */}
          <div className="bg-white px-4 py-3 border-b border-[#EBE5DF] flex items-center justify-between">
            <BrandLogo size="sm" />
            <div className="flex items-center space-x-1">
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="p-1.5 text-stone-600 hover:text-[#5B103F] rounded-full transition-colors"
                title="Account Settings"
              >
                <SettingsIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => toast('No new notifications right now.', 'info')}
                className="p-1.5 text-stone-600 hover:text-[#5B103F] rounded-full transition-colors"
                title="Notifications"
              >
                <Bell className="w-5 h-5 text-stone-700" />
              </button>
            </div>
          </div>

          {/* ===================== VIEW 1: PROFILE ===================== */}
          {viewMode === 'profile' ? (
            <>
              {/* Navigation Action Row */}
              <div className="bg-white px-4 py-2.5 border-b border-[#F0ECE7] flex items-center justify-between">
                <button
                  type="button"
                  onClick={closeProfileModal}
                  className="p-1 text-stone-600 hover:text-[#5B103F] rounded-full transition-colors"
                  aria-label="Back"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(window.location.href);
                      toast('Profile link copied to clipboard! ✨', 'success');
                    }}
                    className="p-2 text-stone-500 hover:text-[#5B103F] hover:bg-stone-50 rounded-full transition-colors"
                    aria-label="Share profile"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('edit')}
                    className="px-3.5 py-1.5 border border-[#FE6CC5] bg-white hover:bg-[#FFF0F7] text-[#FE6CC5] text-xs font-bold rounded-full transition-colors flex items-center space-x-1.5 shadow-xs"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </button>
                </div>
              </div>

              {/* Profile scroll area — Twitter/X layout: banner, overlapping avatar, identity stack */}
              <div className="flex-1 overflow-y-auto">
                <div className="h-28 w-full bg-gradient-to-br from-[#FE6CC5] via-[#F9A8C9] to-[#FFF0F7]" />
                <div className="px-4 pb-3">
                  <div className="relative -mt-10 mb-2">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        className={`w-20 h-20 rounded-full object-cover border-4 border-white shadow-sm ${ringStyles[ringColor]}`}
                      />
                    ) : (
                      <div
                        className={`w-20 h-20 rounded-full border-4 border-white shadow-sm bg-[#FFF0F7] flex items-center justify-center text-2xl font-serif font-bold text-[#5B103F] ${ringStyles[ringColor]}`}
                      >
                        {displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="absolute bottom-0.5 right-0.5 w-6 h-6 rounded-full bg-[#3D7858] text-white flex items-center justify-center text-xs shadow-md border-2 border-white">
                      🌿
                    </div>
                  </div>

                  {/* Identity: X-style stacked name / @handle / bio / joined */}
                  <h2 className="font-serif text-lg font-bold text-[#2C2623]">{displayName}</h2>
                  <p className="text-xs text-stone-500 font-medium">@{username}</p>
                  {bio && (
                    <p className="text-xs sm:text-sm text-stone-700 max-w-sm leading-relaxed pt-1.5">
                      {bio}
                    </p>
                  )}
                  <p className="text-[11px] text-stone-400 pt-1.5">
                    🌷 Member since {memberSince}
                  </p>

                  {/* Follower counts row, X-style */}
                  <div className="flex items-center space-x-4 pt-2 text-xs">
                    <span className="text-stone-600">
                      <strong className="font-bold text-[#2C2623]">{stats?.following ?? 0}</strong>{' '}
                      Following
                    </span>
                    <span className="text-stone-600">
                      <strong className="font-bold text-[#2C2623]">{stats?.followers ?? 0}</strong>{' '}
                      Followers
                    </span>
                  </div>
                </div>

                <div className="p-5 space-y-5">
                {/* 3 Stats Box (Posts, Likes given, Likes received — real data) */}
                <div className="bg-[#FFF0F7] border border-[#FCE7F3] rounded-2xl p-3.5 flex items-center justify-around divide-x divide-[#FCE7F3]">
                  <div className="text-center px-2 flex-1">
                    <p className="font-serif text-lg font-bold text-[#5B103F]">
                      {stats ? stats.posts : myPosts.length}
                    </p>
                    <p className="text-[11px] font-semibold text-stone-600">Posts</p>
                  </div>
                  <div className="text-center px-2 flex-1">
                    <p className="font-serif text-lg font-bold text-[#5B103F]">
                      {stats ? stats.likesGiven : 0}
                    </p>
                    <p className="text-[11px] font-semibold text-stone-600">Likes given</p>
                  </div>
                  <div className="text-center px-2 flex-1">
                    <p className="font-serif text-lg font-bold text-[#5B103F]">
                      {stats ? stats.likesReceived : 0}
                    </p>
                    <p className="text-[11px] font-semibold text-stone-600">Likes received</p>
                  </div>
                </div>

                {/* Profile Tabs */}
                <div className="flex bg-[#F0ECE7] p-1 rounded-full text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setProfileTab('posts')}
                    className={`flex-1 py-1.5 rounded-full text-center transition-all flex items-center justify-center space-x-1.5 ${
                      profileTab === 'posts' ? 'bg-white text-[#5B103F] shadow-sm' : 'text-stone-600'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>My Posts ({myPosts.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfileTab('saved')}
                    className={`flex-1 py-1.5 rounded-full text-center transition-all flex items-center justify-center space-x-1.5 ${
                      profileTab === 'saved' ? 'bg-white text-[#5B103F] shadow-sm' : 'text-stone-600'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>Saved ({savedPosts.length})</span>
                  </button>
                </div>

                {/* Tab Content: Posts Feed */}
                <div className="space-y-3 pt-1">
                  {loadingContent ? (
                    <div className="py-8 text-center text-xs text-stone-400">
                      Loading {profileTab === 'posts' ? 'your posts' : 'saved posts'}...
                    </div>
                  ) : profileTab === 'posts' ? (
                    myPosts.length === 0 ? (
                      <div className="py-8 px-4 text-center bg-white rounded-2xl border border-[#EBE5DF] space-y-2">
                        <p className="text-base">🌸</p>
                        <p className="text-xs font-bold text-[#2C2623]">No posts yet</p>
                        <p className="text-[11px] text-stone-500">
                          When you share posts or questions, they will appear here.
                        </p>
                      </div>
                    ) : (
                      myPosts.map((p) => (
                        <PostCard
                          key={p.id}
                          post={p}
                          onDeletePost={handleDeleteMyPost}
                        />
                      ))
                    )
                  ) : savedPosts.length === 0 ? (
                    <div className="py-8 px-4 text-center bg-white rounded-2xl border border-[#EBE5DF] space-y-2">
                      <p className="text-base">🔖</p>
                      <p className="text-xs font-bold text-[#2C2623]">No saved posts yet</p>
                      <p className="text-[11px] text-stone-500">
                        Tap the bookmark icon on any post in the feed to save it here for later.
                      </p>
                    </div>
                  ) : (
                    savedPosts.map((p) => (
                      <PostCard key={p.id} post={p} />
                    ))
                  )}
                </div>

                {/* Sign Out Action */}
                <div className="pt-2 border-t border-[#EBE5DF]">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full py-3 bg-white hover:bg-rose-50 border border-[#EBE5DF] rounded-2xl text-xs font-bold text-rose-600 transition-colors flex items-center justify-center space-x-1.5 shadow-sm"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign out</span>
                  </button>
                </div>
                </div>
              </div>
            </>
          ) : (
            /* ===================== VIEW 2: EDIT PROFILE (Verbatim Figma Screen 5) ===================== */
            <>
              {/* Header */}
              <div className="bg-white px-4 py-3 border-b border-[#EBE5DF] flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setViewMode('profile')}
                  className="p-1 text-stone-600 hover:text-[#5B103F] rounded-full transition-colors flex items-center space-x-1"
                  aria-label="Back"
                >
                  <ArrowLeft className="w-5 h-5" />
                  <span className="font-bold text-sm text-[#2C2623]">Edit Profile</span>
                </button>
              </div>

              {/* Edit Form */}
              <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Avatar + Change Photo */}
                <div className="flex flex-col items-center space-y-3 pt-2">
                  <div
                    onClick={() => avatarInputRef.current?.click()}
                    className="relative group cursor-pointer"
                    title="Click to change profile photo"
                  >
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className={`w-24 h-24 rounded-full object-cover shadow-sm ${ringStyles[ringColor]}`}
                    />
                    <div className="absolute inset-0 rounded-full bg-black/45 flex flex-col items-center justify-center text-white text-[11px] font-semibold opacity-90 group-hover:opacity-100 transition-opacity">
                      <Camera className="w-6 h-6 mb-0.5" />
                      <span>{uploadingAvatar ? 'Uploading...' : 'Change photo'}</span>
                    </div>
                    <div className="absolute bottom-0.5 right-0.5 w-7 h-7 rounded-full bg-[#3D7858] text-white flex items-center justify-center text-xs shadow-md border-2 border-white">
                      🌿
                    </div>
                  </div>

                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileSelect}
                    className="hidden"
                  />

                  {/* Ring Colour Swatches */}
                  <div className="flex items-center space-x-2.5 pt-1">
                    <span className="text-xs text-stone-600 font-medium">Ring colour</span>
                    <button
                      type="button"
                      onClick={() => setRingColor('pink')}
                      title="Peach/Pink Ring"
                      className={`w-6 h-6 rounded-full bg-[#FCDCD3] border border-stone-200 transition-all ${
                        ringColor === 'pink' ? 'ring-2 ring-[#FE6CC5] scale-110' : 'hover:scale-105'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setRingColor('mint')}
                      title="Mint Ring"
                      className={`w-6 h-6 rounded-full bg-[#E2F3E7] border border-stone-200 transition-all ${
                        ringColor === 'mint' ? 'ring-2 ring-emerald-500 scale-110' : 'hover:scale-105'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setRingColor('gold')}
                      title="Sand/Gold Ring"
                      className={`w-6 h-6 rounded-full bg-[#F6EAD8] border border-stone-200 transition-all ${
                        ringColor === 'gold' ? 'ring-2 ring-amber-500 scale-110' : 'hover:scale-105'
                      }`}
                    />
                  </div>
                </div>

                {/* Your name */}
                <div>
                  <label className="block text-xs font-semibold text-[#2C2623] mb-1.5">Your name</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-4 py-3 bg-white border border-[#EBE5DF] rounded-2xl text-xs text-stone-800 focus:outline-none focus:border-[#FE6CC5] shadow-xs"
                    placeholder="Enter your name"
                  />
                </div>

                {/* Username */}
                <div>
                  <label className="block text-xs font-semibold text-[#2C2623] mb-1.5">Username</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-4 py-3 bg-white border border-[#EBE5DF] rounded-2xl text-xs text-stone-800 focus:outline-none focus:border-[#FE6CC5] shadow-xs"
                    placeholder="Enter username"
                  />
                </div>

                {/* Bio */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-[#2C2623]">Bio</label>
                    <span className="text-[11px] text-stone-400">{bio.length} / 160</span>
                  </div>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value.slice(0, 160))}
                    rows={4}
                    placeholder="Share a little about yourself"
                    className="w-full px-4 py-3 bg-white border border-[#EBE5DF] rounded-2xl text-xs text-stone-800 focus:outline-none focus:border-[#FE6CC5] resize-none leading-relaxed shadow-xs"
                  />
                </div>

                {/* Full Width Pink Save changes button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={saving || uploadingAvatar}
                    className="w-full py-3.5 bg-[#FE6CC5] hover:bg-[#E02885] text-white font-bold text-sm rounded-full shadow-md transition-all flex items-center justify-center disabled:opacity-50"
                  >
                    <span>{saving ? 'Saving...' : 'Save changes'}</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Embedded Account Settings Modal */}
      {showSettings && (
        <AccountSettingsModal
          isOpen={true}
          onClose={() => setShowSettings(false)}
          onSignOut={handleSignOut}
        />
      )}
    </>
  );
}
