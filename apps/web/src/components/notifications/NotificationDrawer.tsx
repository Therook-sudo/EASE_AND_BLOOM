'use client';

import React from 'react';
import { X, Bell, Heart, MessageCircle, Sparkles, CheckCheck } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function NotificationDrawer({ isOpen, onClose }: Props) {
  if (!isOpen) return null;

  const notifications: any[] = [];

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

        {/* List / Empty State */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col items-center justify-center text-center">
          {notifications.length === 0 ? (
            <div className="space-y-3 py-12 px-4">
              <div className="w-12 h-12 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] mx-auto">
                🌸
              </div>
              <div>
                <h3 className="font-serif text-sm font-bold text-[#2C2623]">
                  All caught up for today
                </h3>
                <p className="text-xs text-stone-500 max-w-[240px] mx-auto mt-1 leading-relaxed">
                  When sisters interact with your posts or replies, your gentle updates will appear here.
                </p>
              </div>
            </div>
          ) : (
            <div className="w-full divide-y divide-[#F7F4F0]">
              {notifications.map((n) => (
                <div key={n.id} className="p-3">
                  <p className="text-xs font-bold text-[#2C2623]">{n.title}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-[#F0ECE7] bg-[#FAF7F5] flex items-center justify-center space-x-1.5 text-[11px] text-stone-500 font-medium">
          <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>All caught up 🌸</span>
        </div>
      </div>
    </div>
  );
}
