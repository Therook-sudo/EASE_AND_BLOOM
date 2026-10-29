'use client';

import React from 'react';
import { X, Bell, Heart, MessageCircle, Sparkles, CheckCheck } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function NotificationDrawer({ isOpen, onClose }: Props) {
  if (!isOpen) return null;

  const mockNotifications = [
    {
      id: 'notif-1',
      type: 'welcome',
      icon: Sparkles,
      iconColor: 'text-[#FE6CC5]',
      iconBg: 'bg-[#FFF0F7]',
      title: 'Welcome to the community',
      description: 'Your gentle space for honest reflections and support is ready.',
      time: 'Just now',
      unread: true,
    },
    {
      id: 'notif-2',
      type: 'like',
      icon: Heart,
      iconColor: 'text-rose-500',
      iconBg: 'bg-rose-50',
      title: 'Amina sent you love',
      description: 'Loved your post: "Today was heavier than I expected..."',
      time: '2h ago',
      unread: false,
    },
    {
      id: 'notif-3',
      type: 'comment',
      icon: MessageCircle,
      iconColor: 'text-purple-600',
      iconBg: 'bg-purple-50',
      title: 'Tolu replied to your question',
      description: '"Ginger and chamomile tea worked wonders for my flare!"',
      time: '5h ago',
      unread: false,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end sm:p-4 bg-black/30 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full sm:max-w-sm h-full sm:h-auto sm:max-h-[85vh] bg-white sm:rounded-3xl shadow-2xl border border-[#EBE5DF] flex flex-col overflow-hidden animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#F0ECE7]">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-[#FAF5F0] flex items-center justify-center text-stone-700">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#2C2623]">Notifications</h2>
              <p className="text-[10px] text-stone-400">Your gentle updates</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#F7F4F0] p-2">
          {mockNotifications.map((n) => {
            const Icon = n.icon;
            return (
              <div
                key={n.id}
                className={`p-3 rounded-2xl flex items-start space-x-3 transition-colors ${
                  n.unread ? 'bg-[#FFF9FC]' : 'hover:bg-stone-50'
                }`}
              >
                <div className={`w-8 h-8 rounded-full ${n.iconBg} ${n.iconColor} flex items-center justify-center shrink-0 mt-0.5`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#2C2623] truncate">{n.title}</p>
                    <span className="text-[10px] text-stone-400 shrink-0 ml-1">{n.time}</span>
                  </div>
                  <p className="text-[11px] text-stone-600 line-clamp-2 mt-0.5 leading-snug">
                    {n.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-[#F0ECE7] bg-[#FAF7F5] flex items-center justify-center space-x-1.5 text-[11px] text-stone-500 font-medium">
          <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>All caught up for today 🌸</span>
        </div>
      </div>
    </div>
  );
}
