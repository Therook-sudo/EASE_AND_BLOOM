'use client';

import React, { useState } from 'react';
import {
  X,
  ArrowLeft,
  Share2,
  Camera,
  Edit3,
  Settings as SettingsIcon,
  ChevronRight,
  LogOut,
} from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { AccountSettingsModal } from '../settings/AccountSettingsModal';
import { toast } from '../ui/Toast';

export default function ProfileModal() {
  const { user, isProfileModalOpen, closeProfileModal, updateProfile, logout } = useAuthStore();

  const [viewMode, setViewMode] = useState<'profile' | 'edit'>('profile');
  const [showSettings, setShowSettings] = useState(false);
  const [displayName, setDisplayName] = useState(user?.profile?.displayName || 'Maya');
  const [username, setUsername] = useState(user?.profile?.username || 'mayablooms');
  const [bio, setBio] = useState(
    user?.profile?.bio || 'Mum of two 🌿 PCOS warrior. Here for soft mornings, good tea and real talk.'
  );
  const [ringColor, setRingColor] = useState<'pink' | 'mint' | 'gold'>('pink');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (user) {
      setDisplayName(user.profile.displayName || 'Maya');
      setUsername(user.profile.username || 'mayablooms');
      setBio(
        user.profile.bio || 'Mum of two 🌿 PCOS warrior. Here for soft mornings, good tea and real talk.'
      );
    }
  }, [user, isProfileModalOpen]);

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
                  <div className="bg-[#FFF0F7] border border-[#FCE7F3] rounded-2xl p-3 text-center">
                    <p className="font-serif text-lg font-bold text-[#5B103F]">42</p>
                    <p className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider">Posts</p>
                  </div>
                  <div className="bg-[#FFF0F7] border border-[#FCE7F3] rounded-2xl p-3 text-center">
                    <p className="font-serif text-lg font-bold text-[#5B103F]">128</p>
                    <p className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider">Hugs given</p>
                  </div>
                  <div className="bg-[#FFF0F7] border border-[#FCE7F3] rounded-2xl p-3 text-center">
                    <p className="font-serif text-lg font-bold text-[#5B103F]">217</p>
                    <p className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider">Hugs received</p>
                  </div>
                </div>

                {/* User Posts in Profile */}
                <div className="space-y-3 pt-2">
                  <div className="bg-white rounded-2xl p-4 border border-[#EBE5DF] space-y-2 shadow-sm">
                    <div className="flex items-center space-x-2.5">
                      <img
                        src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80"
                        alt={displayName}
                        className="w-8 h-8 rounded-full object-cover border border-[#EBE5DF]"
                      />
                      <div>
                        <p className="text-xs font-bold text-[#2C2623]">{displayName}</p>
                        <p className="text-[10px] text-stone-400">2h ago · Motherhood</p>
                      </div>
                    </div>
                    <p className="text-xs text-stone-800 leading-relaxed">
                      5 weeks postpartum and I finally slept 4 hours straight! Did anyone else get a second wind around month 2?
                    </p>
                    <div className="flex items-center space-x-2 pt-1 text-stone-400 text-xs">
                      <span>♥ 24</span>
                      <span>💬 14</span>
                      <span>🔗 6</span>
                    </div>
                  </div>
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
