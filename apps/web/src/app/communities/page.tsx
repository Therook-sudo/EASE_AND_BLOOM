'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Plus, Users as UsersIcon, X } from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { CommunitySummary } from '../../lib/types';
import { apiRequest } from '../../lib/api';
import { toast } from '../../components/ui/Toast';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { AppSidebar } from '../../components/layout/AppSidebar';
import { AppRightRail } from '../../components/layout/AppRightRail';
import AuthModal from '../../components/auth/AuthModal';

const EMOJI_CHOICES = ['🌸', '🔬', '🤱', '🧠', '💪', '💼', '🕊️', '🎨', '📚', '🌱', '🫶', '✨'];

/**
 * Communities — X-style spaces sisters create and curate.
 * Every community carries its own house guidelines; joining means agreeing to them.
 */
export default function CommunitiesPage() {
  const router = useRouter();
  const { isAuthenticated, openAuthModal } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'discover' | 'mine'>('discover');
  const [communities, setCommunities] = useState<CommunitySummary[]>([]);
  const [myCommunities, setMyCommunities] = useState<CommunitySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);

  // Create form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [guidelines, setGuidelines] = useState('');
  const [iconEmoji, setIconEmoji] = useState('🌸');

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const res = await apiRequest<CommunitySummary[]>('/communities');
        setCommunities(Array.isArray(res) ? res : []);
        if (isAuthenticated) {
          try {
            const mine = await apiRequest<CommunitySummary[]>('/communities?filter=mine');
            setMyCommunities(Array.isArray(mine) ? mine : []);
          } catch {
            setMyCommunities([]);
          }
        } else {
          setMyCommunities([]);
        }
      } catch {
        setCommunities([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [isAuthenticated]);

  const handleJoinToggle = async (community: CommunitySummary) => {
    if (!isAuthenticated) {
      openAuthModal('register');
      return;
    }
    try {
      if (community.isJoined) {
        await apiRequest(`/communities/${community.slug}/leave`, { method: 'POST' });
        toast(`You left ${community.name}.`, 'success');
      } else {
        await apiRequest(`/communities/${community.slug}/join`, { method: 'POST' });
        toast(`Welcome to ${community.name} ${community.iconEmoji || '🌸'}`, 'success');
      }
      const updated = await apiRequest<CommunitySummary[]>('/communities');
      setCommunities(Array.isArray(updated) ? updated : []);
      if (isAuthenticated) {
        const mine = await apiRequest<CommunitySummary[]>('/communities?filter=mine');
        setMyCommunities(Array.isArray(mine) ? mine : []);
      }
    } catch (err: any) {
      toast(err.message || 'Could not update membership.', 'error');
    }
  };

  const handleCreate = async () => {
    if (name.trim().length < 3) {
      toast('Give the community a name (3+ characters).', 'error');
      return;
    }
    setCreating(true);
    try {
      const created = await apiRequest<CommunitySummary>('/communities', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          guidelines: guidelines.trim() || undefined,
          iconEmoji: iconEmoji || undefined,
        }),
      });
      toast('Community created 🌸', 'success');
      setShowCreateModal(false);
      setName('');
      setDescription('');
      setGuidelines('');
      setIconEmoji('🌸');
      if (created?.slug) {
        router.push(`/communities/${created.slug}`);
      } else {
        const res = await apiRequest<CommunitySummary[]>('/communities');
        setCommunities(Array.isArray(res) ? res : []);
      }
    } catch (err: any) {
      toast(err.message || 'Could not create the community.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const openCreate = () => {
    if (!isAuthenticated) {
      openAuthModal('register');
      return;
    }
    setShowCreateModal(true);
  };

  const list = activeTab === 'mine' ? myCommunities : communities;

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex">
      <AuthModal />
      <AppSidebar />

      <div className="w-full max-w-2xl mx-auto lg:mx-0 lg:flex-1 bg-white min-h-screen lg:border-x border-[#EBE5DF] flex flex-col shadow-sm pb-24">
        {/* Top header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#EBE5DF] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Link
              href="/"
              className="p-1.5 text-stone-600 hover:text-[#5B103F] rounded-full hover:bg-stone-100 transition-colors lg:hidden"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="lg:hidden">
              <BrandLogo variant="header" />
            </div>
            <span className="hidden lg:flex items-center space-x-1.5 text-[#5B103F] font-serif text-sm font-bold">
              <UsersIcon className="w-4 h-4" />
              Communities
            </span>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center space-x-1 px-3.5 py-1.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-xs font-bold shadow-sm transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create</span>
          </button>
        </header>

        {/* Heading */}
        <div className="px-5 pt-4">
          <h1 className="font-sans font-bold text-2xl sm:text-3xl text-[#1A1A1A] tracking-tight">
            Communities
          </h1>
          <p className="text-xs text-stone-500 pt-1">
            Spaces where real conversations live — created and led by sisters themselves.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex mt-3 border-b border-[#EBE5DF]">
          {([
            { id: 'discover', label: 'Discover' },
            { id: 'mine', label: `My communities${isAuthenticated ? '' : ''}` },
          ] as const).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 py-3 text-center text-xs font-bold transition-colors relative ${
                activeTab === t.id ? 'text-[#2C2623]' : 'text-stone-400 hover:text-stone-600'
              }`}
            >
              {t.id === 'mine' ? `My communities (${myCommunities.length})` : t.label}
              {activeTab === t.id && (
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1 rounded-full bg-[#FE6CC5]" />
              )}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="divide-y divide-[#F7F4F0]">
          {loading ? (
            <div className="py-16 text-center text-xs text-stone-400">Gathering communities…</div>
          ) : list.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-3">
              <p className="text-base">🌷</p>
              <h3 className="font-serif text-sm font-bold text-[#2C2623]">
                {activeTab === 'mine' ? 'You have not joined a community yet' : 'No communities yet'}
              </h3>
              <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                {activeTab === 'mine'
                  ? 'Join one below, or be the first to create a space of your own.'
                  : 'Be the first — create a corner for the conversations you wish existed.'}
              </p>
              <button
                type="button"
                onClick={openCreate}
                className="mt-1 px-5 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white font-semibold text-xs transition-colors shadow-sm"
              >
                Create a community
              </button>
            </div>
          ) : (
            list.map((c) => (
              <div key={c.id} className="px-4 py-3.5 hover:bg-[#FAF7F5] transition-colors">
                <div className="flex items-start space-x-3">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0"
                    style={{ backgroundColor: `${c.bannerColor || '#FE6CC5'}22`, border: `1px solid ${c.bannerColor || '#FE6CC5'}55` }}
                  >
                    {c.iconEmoji || '🌸'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/communities/${c.slug}`}
                      className="text-sm font-bold text-[#2C2623] hover:underline"
                    >
                      {c.name}
                    </Link>
                    <p className="text-[11px] text-stone-400">
                      {c.memberCount} members · {c.postsCount} posts · by @{c.creator?.username || 'sister'}
                    </p>
                    {c.description && (
                      <p className="text-xs text-stone-600 pt-1 line-clamp-2 leading-relaxed">
                        {c.description}
                      </p>
                    )}
                  </div>
                  {c.isOwner ? (
                    <span className="px-3 py-1.5 rounded-full border border-[#FCE7F3] bg-[#FFF0F7] text-[#5B103F] text-[11px] font-bold shrink-0">
                      Owner
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleJoinToggle(c)}
                      className={`px-4 py-1.5 rounded-full text-[11px] font-bold shrink-0 transition-colors ${
                        c.isJoined
                          ? 'border border-[#EBE5DF] bg-white text-[#2C2623] hover:border-rose-300 hover:text-rose-600'
                          : 'bg-[#2C2623] hover:bg-[#5B103F] text-white'
                      }`}
                    >
                      {c.isJoined ? 'Joined' : 'Join'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <AppRightRail />

      {/* Create community modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#EBE5DF] flex flex-col max-h-[85vh] overflow-hidden animate-in fade-in duration-150">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#F0ECE7]">
              <div>
                <h3 className="font-bold text-sm text-[#2C2623]">Create a community</h3>
                <p className="text-[10px] text-stone-400">Set the tone — sisters join when they agree to your guidelines.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#2C2623] mb-1">Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  placeholder="e.g. The 1% Engineers"
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F5] rounded-xl text-xs border border-[#EBE5DF] focus:outline-none focus:border-[#FE6CC5]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2C2623] mb-1">
                  Description <span className="text-stone-400 font-normal">(optional)</span>
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={280}
                  rows={2}
                  placeholder="What makes this space special?"
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F5] rounded-xl text-xs border border-[#EBE5DF] focus:outline-none focus:border-[#FE6CC5] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2C2623] mb-1">
                  House guidelines <span className="text-stone-400 font-normal">(shown before joining)</span>
                </label>
                <textarea
                  value={guidelines}
                  onChange={(e) => setGuidelines(e.target.value)}
                  maxLength={2000}
                  rows={4}
                  placeholder={'Be kind and keep it honest.\nNo medical advice — share experiences, not prescriptions.'}
                  className="w-full px-3.5 py-2.5 bg-[#FAF7F5] rounded-xl text-xs border border-[#EBE5DF] focus:outline-none focus:border-[#FE6CC5] resize-none leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2C2623] mb-1">Pick an emoji</label>
                <div className="flex flex-wrap gap-1.5">
                  {EMOJI_CHOICES.map((e) => (
                    <button
                      key={e}
                      type="button"
                      onClick={() => setIconEmoji(e)}
                      className={`w-8 h-8 rounded-full text-base flex items-center justify-center transition-colors ${
                        iconEmoji === e ? 'bg-[#FFF0F7] ring-2 ring-[#FE6CC5]' : 'hover:bg-[#FAF5F0]'
                      }`}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-[#F0ECE7] flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-full border border-[#EBE5DF] text-stone-600 text-xs font-bold hover:bg-[#FAF7F5] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={creating}
                className="px-5 py-2 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
              >
                {creating ? 'Creating…' : 'Create community 🌸'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
