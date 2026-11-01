'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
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
} from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { AccountSettingsModal } from '../settings/AccountSettingsModal';
import { toast } from '../ui/Toast';

export default function ProfileModal() {
  const { user, isProfileModalOpen, closeProfileModal, updateProfile, logout } = useAuthStore();

  const [viewMode, setViewMode] = useState<'profile' | 'edit'>('profile');
  const [profileTab, setProfileTab] = useState<'posts' | 'saved'>('posts');
  const [showSettings, setShowSettings] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [ringColor, setRingColor] = useState<'pink' | 'mint' | 'gold'>('pink');
  const [saving, setSaving] = useState(false);

  const [myPosts, setMyPosts] = useState<any[]>([]);
  const [savedPosts, setSavedPosts] = useState<any[]>([]);
  const [loadingContent, setLoadingContent] = useState(false);

  useEffect(() => {
    if (user) {
      setDisplayName(user.profile?.displayName || user.email?.split('@')[0] || 'Sister');
      setUsername(user.profile?.username || user.email?.split('@')[0] || 'sister');
      setBio(user.profile?.bio || 'Growing and healing gently 🌿');
    }
  }, [user]);

  useEffect(() => {
    if (isProfileModalOpen && user) {
      loadProfileContent();
    }
  }, [isProfileModalOpen, user]);

  const loadProfileContent = async () => {
    setLoadingContent(true);
    try {
      const [postsRes, bookmarksRes] = await Promise.all([
        apiRequest<any[]>('/posts/user/my-posts').catch(() => []),
        apiRequest<any[]>('/posts/user/bookmarks').catch(() => []),
      ]);
      setMyPosts(Array.isArray(postsRes) ? postsRes : []);
      setSavedPosts(Array.isArray(bookmarksRes) ? bookmarksRes : []);
    } catch {
      setMyPosts([]);
      setSavedPosts([]);
    } finally {
      setLoadingContent(false);
    }
  };

  if (!isProfileModalOpen) return null;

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
        }),
      });

      updateProfile({
        displayName,
        username,
        bio,
      });

      setViewMode('profile');
    } catch {
      updateProfile({
        displayName,
        username,
        bio,
      });
      setViewMode('profile');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = () => {
    logout();
    closeProfileModal();
  };

  const ringStyles = {
    pink: 'ring-4 ring-[#FE6CC5]/40 border-2 border-white',
    mint: 'ring-4 ring-emerald-300 border-2 border-white',
    gold: 'ring-4 ring-amber-300 border-2 border-white',
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm overflow-hidden">
        <div className="w-full max-w-sm sm:max-w-md bg-[#FAF7F5] sm:rounded-3xl shadow-2xl border border-[#EBE5DF] flex flex-col h-full sm:h-[90vh] max-h-[820px] overflow-hidden">
          {/* ===================== VIEW 1: PROFILE ===================== */}
          {viewMode === 'profile' ? (
            <>
              {/* Top Bar */}
              <div className="bg-white px-4 py-3 border-b border-[#EBE5DF] flex items-center justify-between">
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
                    onClick={() => setShowSettings(true)}
                    className="p-2 text-stone-500 hover:text-[#5B103F] hover:bg-stone-50 rounded-full transition-colors"
                    aria-label="Account Settings"
                  >
                    <SettingsIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('edit')}
                    className="px-3.5 py-1.5 border border-[#EBE5DF] bg-white hover:bg-stone-50 text-[#2C2623] text-xs font-semibold rounded-full transition-colors flex items-center space-x-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </button>
                </div>
              </div>

              {/* Profile Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Avatar + Info */}
                <div className="flex flex-col items-center text-center space-y-2">
                  <div className="relative">
                    <img
                      src={
                        user?.profile?.avatarUrl ||
                        'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&auto=format&fit=crop&q=80'
                      }
                      alt={displayName}
                      className={`w-20 h-20 rounded-full object-cover ${ringStyles[ringColor]}`}
                    />
                    <div className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-[#3D7858] text-white flex items-center justify-center text-xs shadow-sm border border-white">
                      🌿
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-center space-x-1.5">
                      <h2 className="font-serif text-xl font-bold text-[#2C2623]">{displayName}</h2>
                      <span className="text-[#FE6CC5] text-sm">●</span>
                    </div>
                    <p className="text-xs text-stone-500">@{username}</p>
                  </div>

                  <p className="text-xs sm:text-sm text-stone-700 max-w-xs leading-relaxed">
                    {bio}
                  </p>

                  <p className="text-[11px] text-stone-400">
                    Member since Jan 2026 · Lagos, Nigeria
                  </p>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setProfileTab('posts')}
                    className={`border rounded-2xl p-3 text-center transition-all ${
                      profileTab === 'posts'
                        ? 'bg-[#FFF0F7] border-[#FE6CC5]'
                        : 'bg-white border-[#EBE5DF] hover:bg-stone-50'
                    }`}
                  >
                    <p className="font-serif text-lg font-bold text-[#5B103F]">{myPosts.length}</p>
                    <p className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider">My Posts</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfileTab('saved')}
                    className={`border rounded-2xl p-3 text-center transition-all ${
                      profileTab === 'saved'
                        ? 'bg-[#FFF0F7] border-[#FE6CC5]'
                        : 'bg-white border-[#EBE5DF] hover:bg-stone-50'
                    }`}
                  >
                    <p className="font-serif text-lg font-bold text-[#5B103F]">{savedPosts.length}</p>
                    <p className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider">Saved</p>
                  </button>
                  <div className="bg-[#FFF0F7] border border-[#FCE7F3] rounded-2xl p-3 text-center">
                    <p className="font-serif text-lg font-bold text-[#5B103F]">🌿</p>
                    <p className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider">Community</p>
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

                {/* Tab Content */}
                <div className="space-y-3 pt-1">
                  {loadingContent ? (
                    <div className="py-8 text-center text-xs text-stone-400">
                      Loading {profileTab === 'posts' ? 'your posts' : 'saved posts'}...
                    </div>
                  ) : profileTab === 'posts' ? (
                    myPosts.length === 0 ? (
                      <div className="py-8 px-4 text-center bg-white rounded-2xl border border-[#EBE5DF] space-y-2">
                        <p className="text-sm">🌸</p>
                        <p className="text-xs font-bold text-[#2C2623]">No posts yet</p>
                        <p className="text-[11px] text-stone-500">
                          When you share reflections or questions, they will appear here.
                        </p>
                      </div>
                    ) : (
                      myPosts.map((p) => (
                        <div key={p.id} className="bg-white rounded-2xl p-4 border border-[#EBE5DF] space-y-2 shadow-sm">
                          <p className="text-xs text-stone-800 leading-relaxed whitespace-pre-wrap">{p.content}</p>
                          <div className="flex items-center space-x-3 pt-1 text-stone-400 text-xs">
                            <span className="flex items-center space-x-1">
                              <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                              <span>{p.likesCount || 0}</span>
                            </span>
                            <span className="flex items-center space-x-1">
                              <MessageCircle className="w-3.5 h-3.5 text-stone-400" />
                              <span>{p.commentsCount || 0}</span>
                            </span>
                          </div>
                        </div>
                      ))
                    )
                  ) : savedPosts.length === 0 ? (
                    <div className="py-8 px-4 text-center bg-white rounded-2xl border border-[#EBE5DF] space-y-2">
                      <p className="text-sm">🔖</p>
                      <p className="text-xs font-bold text-[#2C2623]">No saved posts yet</p>
                      <p className="text-[11px] text-stone-500">
                        Tap the bookmark icon on any post in the feed to save it here for later.
                      </p>
                    </div>
                  ) : (
                    savedPosts.map((p) => (
                      <div key={p.id} className="bg-white rounded-2xl p-4 border border-[#EBE5DF] space-y-2 shadow-sm">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-bold text-[#2C2623]">
                            {p.author?.displayName || 'Sister'}
                          </span>
                          <span className="text-[10px] text-stone-400">@{p.author?.username}</span>
                        </div>
                        <p className="text-xs text-stone-800 leading-relaxed whitespace-pre-wrap">{p.content}</p>
                        <div className="flex items-center space-x-3 pt-1 text-stone-400 text-xs">
                          <span className="flex items-center space-x-1">
                            <Heart className="w-3.5 h-3.5 text-rose-400" />
                            <span>{p.likesCount || 0}</span>
                          </span>
                          <span className="flex items-center space-x-1">
                            <Bookmark className="w-3.5 h-3.5 text-[#5B103F] fill-[#5B103F]" />
                            <span>Saved</span>
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Settings & Sign Out Actions */}
                <div className="space-y-2 pt-2 border-t border-[#EBE5DF]">
                  <button
                    type="button"
                    onClick={() => setShowSettings(true)}
                    className="w-full bg-white p-3.5 rounded-2xl border border-[#EBE5DF] flex items-center justify-between text-xs font-semibold text-[#2C2623] hover:bg-[#FAF7F5] transition-colors shadow-sm"
                  >
                    <div className="flex items-center space-x-2.5">
                      <SettingsIcon className="w-4 h-4 text-stone-500" />
                      <span>Account Settings</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-stone-400" />
                  </button>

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
            </>
          ) : (
            /* ===================== VIEW 2: EDIT PROFILE ===================== */
            <>
              {/* Top Bar */}
              <div className="bg-white px-4 py-3 border-b border-[#EBE5DF] flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setViewMode('profile')}
                  className="p-1 text-stone-600 hover:text-[#5B103F] rounded-full transition-colors"
                  aria-label="Back"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h1 className="font-serif text-lg font-bold text-[#2C2623]">Edit Profile</h1>
              </div>

              {/* Edit Form */}
              <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4">
                {/* Avatar + Change Photo */}
                <div className="flex flex-col items-center space-y-2 pt-2">
                  <div className="relative group cursor-pointer">
                    <img
                      src={
                        user?.profile?.avatarUrl ||
                        'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&auto=format&fit=crop&q=80'
                      }
                      alt={displayName}
                      className={`w-20 h-20 rounded-full object-cover ${ringStyles[ringColor]}`}
                    />
                    <div className="absolute inset-0 rounded-full bg-black/40 flex flex-col items-center justify-center text-white text-[10px] font-medium opacity-90 group-hover:opacity-100 transition-opacity">
                      <Camera className="w-5 h-5 mb-0.5" />
                      <span>Change photo</span>
                    </div>
                    <div className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-[#3D7858] text-white flex items-center justify-center text-xs shadow-sm border border-white">
                      🌿
                    </div>
                  </div>

                  {/* Ring Colour Swatches */}
                  <div className="flex items-center space-x-2 pt-1">
                    <span className="text-[11px] text-stone-500 font-medium">Ring colour</span>
                    <button
                      type="button"
                      onClick={() => setRingColor('pink')}
                      className={`w-5 h-5 rounded-full bg-[#FE6CC5] ${
                        ringColor === 'pink' ? 'ring-2 ring-stone-700' : ''
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setRingColor('mint')}
                      className={`w-5 h-5 rounded-full bg-emerald-400 ${
                        ringColor === 'mint' ? 'ring-2 ring-stone-700' : ''
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setRingColor('gold')}
                      className={`w-5 h-5 rounded-full bg-amber-400 ${
                        ringColor === 'gold' ? 'ring-2 ring-stone-700' : ''
                      }`}
                    />
                  </div>
                </div>

                {/* Your name */}
                <div>
                  <label className="block text-xs font-semibold text-[#2C2623] mb-1">Your name</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 focus:outline-none focus:border-[#FE6CC5]"
                  />
                </div>

                {/* Username */}
                <div>
                  <label className="block text-xs font-semibold text-[#2C2623] mb-1">Username</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 focus:outline-none focus:border-[#FE6CC5]"
                  />
                </div>

                {/* Bio */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-[#2C2623]">Bio</label>
                    <span className="text-[11px] text-stone-400">{bio.length} / 160</span>
                  </div>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value.slice(0, 160))}
                    rows={3}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 focus:outline-none focus:border-[#FE6CC5] resize-none leading-relaxed"
                  />
                </div>

                {/* Save changes button */}
                <div className="pt-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-3.5 bg-[#FE6CC5] hover:bg-[#E02885] text-white font-bold text-xs sm:text-sm rounded-full shadow-md transition-all flex items-center justify-center disabled:opacity-50"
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
