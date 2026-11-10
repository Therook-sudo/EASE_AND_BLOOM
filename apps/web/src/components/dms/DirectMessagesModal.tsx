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
import { EmojiPicker } from '../ui/EmojiPicker';
import { SuggestedSisters } from './SuggestedSisters';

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
  const [hasPendingRequest, setHasPendingRequest] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Live state
  const defaultConversations: any[] = [];
  const defaultMessages: any[] = [];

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
      const data = (await apiRequest<any>('/dms/conversations')) as Conversation[];
      setConversations(Array.isArray(data) ? data : []);
    } catch {
      setConversations([]);
    }
  };

  const fetchMutualSisters = async () => {
    try {
      const data = (await apiRequest<any>('/users/connections/mutuals')) as MutualSister[];
      setMutualSisters(Array.isArray(data) ? data : []);
    } catch {
      setMutualSisters([]);
    }
  };

  const openChatWith = async (conv: any) => {
    setSelectedConversation(conv);
    setActiveView('chat');
    try {
      const data = await apiRequest<{ messages: any[] }>(`/dms/conversations/${conv.id}/messages`);
      if (data && Array.isArray(data.messages)) {
        setMessages(data.messages);
      } else {
        setMessages([]);
      }
    } catch {
      setMessages([]);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim() || !selectedConversation) return;

    const text = messageText.trim();
    setMessageText('');

    try {
      const res = await apiRequest<any>(`/dms/conversations/${selectedConversation.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: text }),
      });

      const newMsg: DirectMessage = {
        id: res.id || `msg-${Date.now()}`,
        conversationId: selectedConversation.id,
        senderId: 'current-user',
        content: res.content || text,
        createdAt: 'Just now',
        isMine: true,
      };

      setMessages((prev) => [...prev, newMsg]);
      fetchConversations();
    } catch (err: any) {
      toast(err.message || 'Could not send message', 'error');
    }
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
                All {conversations.length}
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
                Mutuals {conversations.filter((c) => c.otherParticipant?.isMutual).length}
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
                Requests 0
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto px-4 py-2 space-y-3">
              {/* Recent Section */}
              <div className="space-y-1">
                <div className="space-y-1">
                  {conversations.length === 0 ? (
                    <div className="py-12 px-4 text-center space-y-3">
                      <div className="w-12 h-12 rounded-full bg-[#FFF0F7] flex items-center justify-center text-xl text-[#FE6CC5] mx-auto">
                        🌸
                      </div>
                      <p className="font-serif text-sm font-bold text-[#2C2623]">No messages yet</p>
                      <p className="text-xs text-stone-500 max-w-xs mx-auto">
                        Connect with a sister to start a conversation. Follow each other and your chat opens up.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowNewChatSheet(true)}
                        className="mt-2 px-4 py-2 rounded-full bg-[#FE6CC5] text-white text-xs font-semibold hover:bg-[#e855b0] transition-colors"
                      >
                        Start conversation
                      </button>
                    </div>
                  ) : (
                    conversations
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
                          {conv.otherParticipant?.avatarUrl ? (
                            <img
                              src={conv.otherParticipant.avatarUrl}
                              alt={conv.otherParticipant?.displayName}
                              className="w-10 h-10 rounded-full object-cover border border-[#EBE5DF] shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-[#FFF0F7] border border-[#FCE7F3] flex items-center justify-center text-sm font-bold text-[#5B103F] shrink-0">
                              {(conv.otherParticipant?.displayName || '?').charAt(0).toUpperCase()}
                            </div>
                          )}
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
                    ))
                  )}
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
                {selectedConversation?.otherParticipant?.avatarUrl ? (
                  <img
                    src={selectedConversation.otherParticipant.avatarUrl}
                    alt={selectedConversation?.otherParticipant?.displayName || 'Sister'}
                    className="w-9 h-9 rounded-full object-cover border border-[#EBE5DF]"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#FFF0F7] border border-[#FCE7F3] flex items-center justify-center text-xs font-bold text-[#5B103F]">
                    {(selectedConversation?.otherParticipant?.displayName || '?').charAt(0).toUpperCase()}
                  </div>
                )}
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

            {/* Emoji Picker Popover */}
            {showEmojiPicker && (
              <div className="p-2 bg-[#FAF7F5] border-t border-[#EBE5DF]">
                <EmojiPicker
                  onSelectEmoji={(emoji) => setMessageText((prev) => prev + emoji)}
                  onClose={() => setShowEmojiPicker(false)}
                />
              </div>
            )}

            {/* Chat Bottom Input */}
            <form
              onSubmit={handleSendMessage}
              className="p-3 bg-white border-t border-[#EBE5DF] flex items-center space-x-2"
            >
              <button
                type="button"
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className={`p-1.5 transition-colors ${
                  showEmojiPicker ? 'text-[#FE6CC5]' : 'text-stone-400 hover:text-[#FE6CC5]'
                }`}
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

        {/* ===================== NEW MESSAGE SHEET ===================== */}
        {showNewChatSheet && (
          <div className="absolute inset-0 z-30 bg-white flex flex-col p-5 space-y-4 animate-in fade-in duration-150">
            <div className="flex items-center justify-between pb-2 border-b border-[#F0ECE7]">
              <div>
                <h3 className="font-bold text-sm text-[#2C2623]">New message</h3>
                <p className="text-[10px] text-stone-400">Connect with a sister to start a conversation</p>
              </div>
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
              {mutualSisters.length === 0 ? (
                <div className="py-4 text-center space-y-2">
                  <p className="text-xs font-bold text-[#2C2623]">No mutual sisters yet</p>
                  <p className="text-[11px] text-stone-400 max-w-xs mx-auto">
                    To keep things safe, you can message sisters once you follow each other. Say hello by following someone below.
                  </p>
                </div>
              ) : (
                mutualSisters
                  .filter((m) =>
                    (m.displayName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (m.username || '').toLowerCase().includes(searchQuery.toLowerCase())
                  )
                  .map((sis) => (
                    <div
                      key={sis.userId}
                      onClick={async () => {
                        setShowNewChatSheet(false);
                        try {
                          const conv = await apiRequest<any>('/dms/conversations', {
                            method: 'POST',
                            body: JSON.stringify({ recipientId: sis.userId }),
                          });
                          openChatWith(conv);
                        } catch (err: any) {
                          toast(err.message || 'Could not open chat', 'error');
                        }
                      }}
                      className="p-2.5 rounded-2xl hover:bg-[#FAF7F5] border border-[#EBE5DF] flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <div className="flex items-center space-x-3">
                        {sis.avatarUrl ? (
                          <img
                            src={sis.avatarUrl}
                            alt={sis.displayName}
                            className="w-9 h-9 rounded-full object-cover border border-[#EBE5DF]"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#FFF0F7] border border-[#FCE7F3] flex items-center justify-center text-xs font-bold text-[#5B103F]">
                            {sis.displayName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-bold text-[#2C2623]">{sis.displayName}</p>
                          <p className="text-[11px] text-stone-400">@{sis.username}</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFF0F7] text-[#6D2AA1]">
                        💜 Mutual
                      </span>
                    </div>
                  ))
              )}
              <div className="pt-2">
                <SuggestedSisters onBecameMutual={fetchMutualSisters} />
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
