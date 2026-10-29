'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Conversation, DirectMessage, MutualSister } from '@/lib/types';
import { apiRequest } from '@/lib/api';
import {
  X,
  Search,
  ArrowLeft,
  Send,
  MoreHorizontal,
  Bell,
  SquarePen,
  Smile,
  VolumeX,
  UserX,
  Flag,
  CheckCheck
} from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo';
import { toast } from '../ui/Toast';

interface DirectMessagesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRecipientId?: string | null;
}

export function DirectMessagesModal({
  isOpen,
  onClose,
  initialRecipientId,
}: DirectMessagesModalProps) {
  const [activeView, setActiveView] = useState<'inbox' | 'chat'>('inbox');
  const [showNewChatSheet, setShowNewChatSheet] = useState(false);
  const [showChatOptionsMenu, setShowChatOptionsMenu] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [mutualSisters, setMutualSisters] = useState<MutualSister[]>([]);
  
  const [activeTab, setActiveTab] = useState<'all' | 'mutuals' | 'requests'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [hasPendingRequest, setHasPendingRequest] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Seed sample conversations matching Figma
  const defaultConversations: any[] = [
    {
      id: 'conv-sarah',
      otherParticipant: {
        id: 'sarah-1',
        displayName: 'Sarah M.',
        username: 'sarahgrows',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        isMutual: true,
      },
      lastMessage: {
        content: 'Anytime, babe! Try to eat something war...',
        createdAt: new Date(Date.now() - 2 * 60000).toISOString(),
      },
      unreadCount: 1,
      timeAgo: '2m ago',
    },
    {
      id: 'conv-tolu',
      otherParticipant: {
        id: 'tolu-1',
        displayName: 'Tolu A.',
        username: 'tolu.a',
        avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
        isMutual: true,
      },
      lastMessage: {
        content: 'Thinking of you after yesterday 🌷',
        createdAt: new Date(Date.now() - 60 * 60000).toISOString(),
      },
      unreadCount: 1,
      timeAgo: '1h ago',
    },
    {
      id: 'conv-chioma',
      otherParticipant: {
        id: 'chioma-1',
        displayName: 'Chioma O.',
        username: 'chioma_o',
        avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
        isMutual: false,
      },
      lastMessage: {
        content: 'Sending you so much love tonight',
        createdAt: new Date(Date.now() - 24 * 3600000).toISOString(),
      },
      unreadCount: 0,
      timeAgo: 'Yesterday',
    },
    {
      id: 'conv-funmi',
      otherParticipant: {
        id: 'funmi-1',
        displayName: 'Nurse Funmi',
        username: 'nursefunmi',
        avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
        isMutual: true,
        isVerified: true,
      },
      lastMessage: {
        content: 'So glad the tea tips helped, Maya! Be eas...',
        createdAt: new Date(Date.now() - 3 * 24 * 3600000).toISOString(),
      },
      unreadCount: 0,
      timeAgo: '3d ago',
    },
  ];

  const defaultMessages: any[] = [
    {
      id: 'm1',
      senderId: 'sarah-1',
      content:
        "Saw your post about finally getting 4 hours of sleep and I had to say it: you're doing so well, mama. 💛 Those first months are such a blur.",
      createdAt: '9:14 AM',
    },
    {
      id: 'm2',
      senderId: 'current-user',
      content:
        'Sarah, this honestly made my day. Thank you. 🥹 I was so drained yesterday, I could barely keep my eyes open.',
      createdAt: '9:18 AM',
      isRead: true,
    },
    {
      id: 'm3',
      senderId: 'sarah-1',
      content:
        'Anytime, babe! Try to eat something warm today if you can. No need to reply. Rest first, always. 🌷',
      createdAt: '9:21 AM',
    },
  ];

  useEffect(() => {
    if (isOpen) {
      fetchConversations();
      fetchMutualSisters();
    } else {
      setActiveView('inbox');
      setSelectedConversation(null);
      setShowNewChatSheet(false);
      setShowChatOptionsMenu(false);
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeView]);

  const fetchConversations = async () => {
    try {
      const data = await apiRequest<Conversation[]>('/dms/conversations');
      if (data && data.length > 0) {
        setConversations(data);
      } else {
        setConversations(defaultConversations);
      }
    } catch {
      setConversations(defaultConversations);
    }
  };

  const fetchMutualSisters = async () => {
    try {
      const data = await apiRequest<MutualSister[]>('/users/connections/mutuals');
      if (data && data.length > 0) {
        setMutualSisters(data);
      } else {
        setMutualSisters([
          {
            id: 'sarah-1',
            displayName: 'Sarah M.',
            username: 'sarahgrows',
            avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
            bio: 'Gentle mornings & wellness',
          },
          {
            id: 'tolu-1',
            displayName: 'Tolu A.',
            username: 'tolu.a',
            avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
            bio: 'Mom of three · Self care advocate',
          },
          {
            id: 'funmi-1',
            displayName: 'Nurse Funmi',
            username: 'nursefunmi',
            avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
            bio: 'Maternal health nurse practitioner',
          },
        ]);
      }
    } catch {
      setMutualSisters([
        {
          id: 'sarah-1',
          displayName: 'Sarah M.',
          username: 'sarahgrows',
          avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
          bio: 'Gentle mornings & wellness',
        },
      ]);
    }
  };

  const openChatWith = (conv: any) => {
    setSelectedConversation(conv);
    setMessages(defaultMessages);
    setActiveView('chat');
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;

    const newMsg = {
      id: `msg-${Date.now()}`,
      senderId: 'current-user',
      content: messageText.trim(),
      createdAt: 'Just now',
      isRead: false,
    };

    setMessages((prev) => [...prev, newMsg]);
    setMessageText('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm overflow-hidden">
      <div className="w-full max-w-sm sm:max-w-md bg-[#FAF7F5] sm:rounded-3xl shadow-2xl border border-[#EBE5DF] flex flex-col h-full sm:h-[90vh] max-h-[820px] overflow-hidden relative">
        {/* ===================== VIEW 1: INBOX ===================== */}
        {activeView === 'inbox' && (
          <>
            {/* Top Bar */}
            <div className="bg-white px-4 py-3 border-b border-[#EBE5DF] flex items-center justify-between">
              <BrandLogo size="sm" />
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  className="p-1.5 text-stone-600 hover:text-[#5B103F] rounded-full transition-colors"
                  aria-label="Notifications"
                >
                  <Bell className="w-5 h-5 text-stone-700" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewChatSheet(true)}
                  className="w-8 h-8 rounded-xl bg-[#FFF0F7] border border-[#FCE7F3] flex items-center justify-center text-[#FE6CC5] hover:bg-[#FCE7F3] transition-colors shadow-sm"
                  aria-label="New Message"
                >
                  <SquarePen className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 text-stone-400 hover:text-stone-700 rounded-full transition-colors"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Screen Title */}
            <div className="px-5 pt-3 pb-1">
              <h1 className="font-serif text-2xl font-bold text-[#2C2623]">Messages</h1>
            </div>

            {/* Tabs */}
            <div className="px-5 py-2.5 flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  activeTab === 'all'
                    ? 'bg-[#FE6CC5] text-white shadow-sm'
                    : 'bg-[#FAF5F0] text-stone-700 border border-[#EBE5DF]'
                }`}
              >
                All 4
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('mutuals')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  activeTab === 'mutuals'
                    ? 'bg-[#FE6CC5] text-white shadow-sm'
                    : 'bg-[#FAF5F0] text-stone-700 border border-[#EBE5DF]'
                }`}
              >
                Mutuals 3
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('requests')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  activeTab === 'requests'
                    ? 'bg-[#FE6CC5] text-white shadow-sm'
                    : 'bg-[#FAF5F0] text-stone-700 border border-[#EBE5DF]'
                }`}
              >
                Requests 1
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto px-4 py-2 space-y-3">
              {/* Message Request Banner */}
              {hasPendingRequest && (activeTab === 'all' || activeTab === 'requests') && (
                <div className="bg-white rounded-2xl p-4 border border-[#EBE5DF] space-y-3 shadow-sm">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <img
                        src="https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=150&auto=format&fit=crop&q=80"
                        alt="Amina N."
                        className="w-10 h-10 rounded-full object-cover border border-[#EBE5DF]"
                      />
                      <div>
                        <div className="flex items-center space-x-1.5">
                          <p className="text-xs font-bold text-[#2C2623]">Amina N.</p>
                          <p className="text-[11px] text-stone-500">@aminawellness</p>
                        </div>
                        <p className="text-[11px] text-stone-600 font-medium">Wants to message you</p>
                      </div>
                    </div>
                    <span className="text-[11px] text-stone-400">Today</span>
                  </div>

                  <div className="flex items-center space-x-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setHasPendingRequest(false);
                        openChatWith({
                          id: 'conv-amina',
                          otherParticipant: {
                            displayName: 'Amina N.',
                            username: 'aminawellness',
                            avatarUrl:
                              'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=150&auto=format&fit=crop&q=80',
                            isMutual: true,
                          },
                        });
                      }}
                      className="px-5 py-2 bg-[#FE6CC5] hover:bg-[#E02885] text-white text-xs font-bold rounded-full shadow-sm transition-all"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => setHasPendingRequest(false)}
                      className="text-xs font-semibold text-stone-500 hover:text-stone-800 transition-colors"
                    >
                      Decline
                    </button>
                  </div>
                  <p className="text-[10px] text-stone-400">She won&apos;t know if you decline.</p>
                </div>
              )}

              {/* Recent Section */}
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-stone-400 px-1 uppercase tracking-wider">
                  Recent
                </h3>
                <div className="space-y-1">
                  {conversations
                    .filter((c) => {
                      if (activeTab === 'mutuals') return c.otherParticipant?.isMutual;
                      if (activeTab === 'requests') return false;
                      return true;
                    })
                    .map((conv) => (
                      <div
                        key={conv.id}
                        onClick={() => openChatWith(conv)}
                        className="bg-white hover:bg-[#FFF9F6] p-3 rounded-2xl border border-[#EBE5DF] flex items-center justify-between cursor-pointer transition-colors shadow-sm"
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <img
                            src={conv.otherParticipant?.avatarUrl}
                            alt={conv.otherParticipant?.displayName}
                            className="w-10 h-10 rounded-full object-cover border border-[#EBE5DF] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center space-x-1.5">
                              <p className="text-xs font-bold text-[#2C2623] truncate">
                                {conv.otherParticipant?.displayName}
                              </p>
                              {conv.otherParticipant?.isMutual && (
                                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFF0F7] text-[#6D2AA1] border border-[#FCE7F3] shrink-0">
                                  💜 Mutual
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-stone-500 truncate max-w-[200px]">
                              {conv.lastMessage?.content}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0 pl-2 flex flex-col items-end space-y-1">
                          <span className="text-[11px] text-stone-400">
                            {(conv as any).timeAgo || '2m ago'}
                          </span>
                          {conv.unreadCount ? (
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          ) : null}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* ===================== VIEW 2: 1-ON-1 CHAT ===================== */}
        {activeView === 'chat' && (
          <>
            {/* Chat Top Bar */}
            <div className="bg-white px-3 py-2.5 border-b border-[#EBE5DF] flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <button
                  type="button"
                  onClick={() => setActiveView('inbox')}
                  className="p-1 text-stone-600 hover:text-[#5B103F] rounded-full transition-colors"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <img
                  src={
                    selectedConversation?.otherParticipant?.avatarUrl ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
                  }
                  alt={selectedConversation?.otherParticipant?.displayName || 'Sarah M.'}
                  className="w-9 h-9 rounded-full object-cover border border-[#EBE5DF]"
                />
                <div>
                  <div className="flex items-center space-x-1.5">
                    <p className="text-xs font-bold text-[#2C2623]">
                      {selectedConversation?.otherParticipant?.displayName || 'Sarah M.'}
                    </p>
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-[#FFF0F7] text-[#6D2AA1]">
                      💜 Mutual
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400">
                    @{selectedConversation?.otherParticipant?.username || 'sarahgrows'}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setShowChatOptionsMenu(true)}
                  className="p-1.5 text-stone-400 hover:text-stone-700 rounded-full transition-colors"
                  aria-label="Chat options"
                >
                  <MoreHorizontal className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 text-stone-400 hover:text-stone-700 rounded-full transition-colors"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Chat Messages Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#FAF7F5]">
              {/* Date Chip */}
              <div className="text-center my-1">
                <span className="px-3 py-1 bg-white border border-[#EBE5DF] rounded-full text-[11px] font-semibold text-stone-500 shadow-sm">
                  Today
                </span>
              </div>

              {messages.map((m) => {
                const isMe = m.senderId === 'current-user';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} space-y-1`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl p-3.5 text-xs sm:text-sm leading-relaxed shadow-sm ${
                        isMe
                          ? 'bg-[#FDF0F6] border border-[#FCE7F3] text-stone-900 rounded-tr-none'
                          : 'bg-white border border-[#EBE5DF] text-stone-800 rounded-tl-none'
                      }`}
                    >
                      {m.content}
                    </div>
                    <div className="flex items-center space-x-1 text-[10px] text-stone-400 px-1">
                      <span>{m.createdAt}</span>
                      {isMe && (
                        <span className="flex items-center text-[#6D2AA1] font-semibold">
                          <CheckCheck className="w-3 h-3 ml-0.5 inline" /> Read
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Chat Bottom Input */}
            <form
              onSubmit={handleSendMessage}
              className="p-3 bg-white border-t border-[#EBE5DF] flex items-center space-x-2"
            >
              <button
                type="button"
                onClick={() => setMessageText((prev) => prev + ' 🌸')}
                className="p-1.5 text-stone-400 hover:text-[#FE6CC5] transition-colors"
                aria-label="Add emoji"
              >
                <Smile className="w-5 h-5" />
              </button>
              <input
                type="text"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder={`Message ${
                  selectedConversation?.otherParticipant?.displayName?.split(' ')[0] || 'sister'
                }...`}
                className="flex-1 px-4 py-2 bg-[#FAF7F5] border border-[#EBE5DF] rounded-full text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5]"
              />
              <button
                type="submit"
                disabled={!messageText.trim()}
                className="w-8 h-8 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] text-white flex items-center justify-center shadow-sm transition-all disabled:opacity-40"
                aria-label="Send message"
              >
                <Send className="w-3.5 h-3.5 -ml-0.5" />
              </button>
            </form>
          </>
        )}

        {/* ===================== NEW MESSAGE BOTTOM SHEET ===================== */}
        {showNewChatSheet && (
          <div className="absolute inset-0 z-20 bg-black/40 backdrop-blur-sm flex items-end">
            <div className="w-full bg-white rounded-t-3xl p-5 border-t border-[#EBE5DF] space-y-4 max-h-[80%] flex flex-col animate-in slide-in-from-bottom duration-200">
              <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto" />
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-[#2C2623]">New message</h3>
                <button
                  type="button"
                  onClick={() => setShowNewChatSheet(false)}
                  className="text-xs font-semibold text-stone-500 hover:text-stone-800"
                >
                  Cancel
                </button>
              </div>

              {/* Search input */}
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name or username"
                  className="w-full pl-9 pr-3.5 py-2 bg-[#FAF7F5] border border-[#EBE5DF] rounded-full text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5]"
                />
              </div>

              {/* Mutual sisters list */}
              <div className="flex-1 overflow-y-auto space-y-2">
                {mutualSisters
                  .filter((m) =>
                    m.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    m.username.toLowerCase().includes(searchQuery.toLowerCase())
                  )
                  .map((sis) => (
                    <div
                      key={sis.id}
                      onClick={() => {
                        setShowNewChatSheet(false);
                        openChatWith({
                          id: `conv-${sis.id}`,
                          otherParticipant: {
                            ...sis,
                            isMutual: true,
                          },
                        });
                      }}
                      className="p-2.5 rounded-2xl hover:bg-[#FAF7F5] border border-[#EBE5DF] flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <div className="flex items-center space-x-3">
                        <img
                          src={sis.avatarUrl}
                          alt={sis.displayName}
                          className="w-9 h-9 rounded-full object-cover border border-[#EBE5DF]"
                        />
                        <div>
                          <p className="text-xs font-bold text-[#2C2623]">{sis.displayName}</p>
                          <p className="text-[11px] text-stone-400">@{sis.username}</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFF0F7] text-[#6D2AA1]">
                        💜 Mutual
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* ===================== CHAT OPTIONS ACTION SHEET ===================== */}
        {showChatOptionsMenu && (
          <div className="absolute inset-0 z-30 bg-black/40 backdrop-blur-sm flex items-end">
            <div className="w-full bg-white rounded-t-3xl p-5 border-t border-[#EBE5DF] space-y-2 animate-in slide-in-from-bottom duration-200">
              <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mb-2" />

              <button
                type="button"
                onClick={() => {
                  setShowChatOptionsMenu(false);
                  toast(`Muted @${selectedConversation?.otherParticipant?.username || 'member'}`, 'info');
                }}
                className="w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center text-stone-600 shrink-0">
                  <VolumeX className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#2C2623]">
                    Mute @{selectedConversation?.otherParticipant?.username || 'member'}
                  </p>
                  <p className="text-[11px] text-stone-500">Hide her posts without her knowing</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowChatOptionsMenu(false);
                  toast(`Blocked @${selectedConversation?.otherParticipant?.username || 'member'}`, 'info');
                }}
                className="w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center text-stone-600 shrink-0">
                  <UserX className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#2C2623]">
                    Block @{selectedConversation?.otherParticipant?.username || 'member'}
                  </p>
                  <p className="text-[11px] text-stone-500">She won&apos;t be able to see or message you</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowChatOptionsMenu(false);
                  toast('Thank you for your report. Our community team is reviewing this.', 'success');
                }}
                className="w-full flex items-center space-x-3 p-3 hover:bg-[#FAF7F5] rounded-2xl text-left transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-rose-50 flex items-center justify-center text-[#D12B58] shrink-0">
                  <Flag className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#D12B58]">
                    Report @{selectedConversation?.otherParticipant?.username || 'member'}
                  </p>
                  <p className="text-[11px] text-stone-500">Let our team know something is wrong</p>
                </div>
              </button>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowChatOptionsMenu(false)}
                  className="w-full py-3 bg-[#FAF5F0] hover:bg-[#EFE8E1] text-stone-700 text-xs font-bold rounded-full transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
