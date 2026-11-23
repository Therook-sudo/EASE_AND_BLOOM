'use client';

import React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  Home as HomeIcon,
  Search as SearchIcon,
  Compass,
  MessageCircle,
  User as UserIcon,
  Users as UsersIcon,
  Plus,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { BrandLogo } from '../brand/BrandLogo';
import { useUnreadMessages } from '../../lib/useUnreadMessages';

const STAFF_ROLES = ['MODERATOR', 'CRISIS_LEAD', 'SUPER_ADMIN'];

/**
 * X-style left sidebar shown on desktop (lg+).
 * Gives the feed room to breathe and gives every nav destination a permanent home,
 * replacing the cramped mobile bottom bar on large screens.
 */
export function AppSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, openProfileModal, openAuthModal, logout } = useAuthStore();
  const unreadChats = useUnreadMessages();

  const items = [
    { key: 'home', label: 'Home', href: '/', icon: HomeIcon },
    { key: 'explore', label: 'Explore', href: '/explore', icon: Compass },
    { key: 'search', label: 'Find sisters', href: '/search', icon: SearchIcon },
    { key: 'communities', label: 'Communities', href: '/communities', icon: UsersIcon },
    { key: 'messages', label: 'Messages', href: '/messages', icon: MessageCircle },
  ];

  // Only staff ever see the way into the admin desk
  if (isAuthenticated && user && STAFF_ROLES.includes(user.role)) {
    items.push({ key: 'admin', label: 'Admin desk', href: '/admin', icon: ShieldCheck });
  }

  const handleProfile = () => {
    if (!isAuthenticated) {
      openAuthModal('login');
      return;
    }
    openProfileModal();
  };

  return (
    <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-[#EBE5DF] bg-white sticky top-0 h-screen px-4 py-5">
      <div className="px-2 pb-4">
        <BrandLogo variant="header" />
      </div>

      <nav className="flex flex-col space-y-1 mt-2">
        {items.map((item) => {
          const active =
            pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => router.push(item.href)}
              className={`flex items-center space-x-3 px-4 py-2.5 rounded-full text-sm transition-colors ${
                active
                  ? 'bg-[#FFF0F7] text-[#5B103F] font-bold'
                  : 'text-stone-600 hover:bg-[#FAF5F0] hover:text-[#5B103F] font-medium'
              }`}
            >
              <span className="relative">
                <Icon className="w-5 h-5" />
                {item.key === 'messages' && unreadChats > 0 && (
                  <span
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#FE6CC5] ring-2 ring-white"
                    aria-label={`${unreadChats} unread chat${unreadChats === 1 ? '' : 's'}`}
                  />
                )}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}

        {isAuthenticated && (
          <button
            type="button"
            onClick={handleProfile}
            className="flex items-center space-x-3 px-4 py-2.5 rounded-full text-sm text-stone-600 hover:bg-[#FAF5F0] hover:text-[#5B103F] font-medium transition-colors"
          >
            <UserIcon className="w-5 h-5" />
            <span>Profile</span>
          </button>
        )}
      </nav>

      <button
        type="button"
        onClick={() => router.push('/')}
        className="mt-6 flex items-center justify-center space-x-2 py-2.5 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] text-white text-sm font-bold shadow-sm transition-all"
      >
        <Plus className="w-4 h-4" />
        <span>New post</span>
      </button>

      <div className="mt-auto">
        {isAuthenticated && user ? (
          <div className="border-t border-[#F0ECE7] pt-3 space-y-2">
            <div className="flex items-center space-x-2.5 px-2">
              <div className="w-9 h-9 rounded-full overflow-hidden bg-[#FFF0F7] border border-[#EBE5DF]">
                {user.profile?.avatarUrl ? (
                  <img src={user.profile.avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="w-full h-full flex items-center justify-center text-xs font-bold text-[#5B103F]">
                    {(user.profile?.displayName || '?').charAt(0)}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#2C2623] truncate">
                  {user.profile?.displayName || 'Sister'}
                </p>
                <p className="text-[10px] text-stone-400 truncate">
                  @{user.profile?.username || 'sister'}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                className="ml-auto p-1.5 text-stone-400 hover:text-rose-600 rounded-full hover:bg-rose-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="w-full py-2.5 rounded-full border border-[#FE6CC5] text-[#FE6CC5] text-sm font-bold hover:bg-[#FFF0F7] transition-colors"
          >
            Sign in
          </button>
        )}
      </div>
    </aside>
  );
}
