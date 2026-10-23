'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Conversation, DirectMessage, MutualSister } from '@/lib/types';
import { apiRequest } from '@/lib/api';
import {
  X,
  MessageCircle,
  Search,
  ArrowLeft,
  Send,
  Sparkles,
  Shield,
  Check,
  Loader2,
  UserCheck,
  Heart,
  Plus,
} from 'lucide-react';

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
  // Navigation: 'inbox' | 'chat' | 'new_chat'
  const [activeView, setActiveView] = useState<'inbox' | 'chat' | 'new_chat'>('inbox');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [mutualSisters, setMutualSisters] = useState<MutualSister[]>([]);
  
  // UI states
  const [loading, setLoading] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [filter, setFilter] = useState<'all' | 'mutual' | 'waiting'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchConversations();
      fetchMutualSisters();

      if (initialRecipientId) {
        startChatWithSister(initialRecipientId);
      }
    } else {
      setActiveView('inbox');
      setSelectedConversation(null);
      setMessages([]);
      setError(null);
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    }
  }, [isOpen, initialRecipientId]);

  // Periodic polling for active chat messages
  useEffect(() => {
    if (activeView === 'chat' && selectedConversation) {
      fetchMessages(selectedConversation.id, false);

      pollIntervalRef.current = setInterval(() => {
        fetchMessages(selectedConversation.id, false);
      }, 4000);

      return () => {
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
        }
      };
    }
  }, [activeView, selectedConversation?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchConversations = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<Conversation[]>('/dms/conversations');
      setConversations(data);
    } catch (err: any) {
      console.error('Failed to load conversations:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMutualSisters = async () => {
    try {
      const data = await apiRequest<MutualSister[]>('/users/connections/mutuals');
      setMutualSisters(data);
    } catch (err: any) {
      console.error('Failed to load mutual connections:', err);
    }
  };

  const fetchMessages = async (conversationId: string, showSpinner = true) => {
    if (showSpinner) setMessagesLoading(true);
    try {
      const data = await apiRequest<{
        conversationId: string;
        otherParticipant: any;
        messages: DirectMessage[];
      }>(`/dms/conversations/${conversationId}/messages`);
      setMessages(data.messages);
    } catch (err: any) {
      console.error('Failed to load messages:', err);
    } finally {
      if (showSpinner) setMessagesLoading(false);
    }
  };

  const startChatWithSister = async (recipientId: string) => {
    setError(null);
    setLoading(true);
    try {
      const conv = await apiRequest<Conversation>('/dms/conversations', {
        method: 'POST',
        body: JSON.stringify({ recipientId }),
      });

      setSelectedConversation(conv);
      setActiveView('chat');
      fetchMessages(conv.id);
      fetchConversations();
    } catch (err: any) {
      setError(err.message || 'Could not open conversation.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent, customContent?: string) => {
    if (e) e.preventDefault();
    const content = customContent || messageText.trim();
    if (!selectedConversation || !content) return;

    setSending(true);
    setError(null);

    try {
      const sent = await apiRequest<DirectMessage>(
        `/dms/conversations/${selectedConversation.id}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ content }),
        },
      );

      setMessages((prev) => [...prev, sent]);
      if (!customContent) setMessageText('');
      fetchConversations();
    } catch (err: any) {
      setError(err.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleSendHugSticker = () => {
    handleSendMessage(undefined, '🤗 [Hug Moment] Sent a warm hug of support and space.');
  };

  if (!isOpen) return null;

  const filteredConversations = conversations.filter((c) => {
    if (filter === 'mutual' && !c.otherParticipant?.isMutual) return false;
    if (searchQuery) {
      const name = c.otherParticipant?.displayName?.toLowerCase() || '';
      const user = c.otherParticipant?.username?.toLowerCase() || '';
      const query = searchQuery.toLowerCase();
      return name.includes(query) || user.includes(query);
    }
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-stone-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-xl bg-[#FAF7F5] rounded-3xl shadow-2xl border border-[#EBE5DF] flex flex-col h-[85vh] max-h-[750px] overflow-hidden">
        {/* ===================== VIEW 1: DMs INBOX ===================== */}
        {activeView === 'inbox' && (
          <>
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-[#EBE5DF] bg-[#FAF7F5]/90 backdrop-blur-sm flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <span className="text-xl">💬</span>
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#2C2623]">Messages</h2>
                  <p className="text-xs text-stone-500">A quiet space for genuine sisterhood</p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setActiveView('new_chat')}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-[#FE6CC5] hover:bg-[#E02885] text-white rounded-full text-xs font-semibold shadow-sm shadow-rose-200/50 transition-all"
                  title="New Chat"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Chat</span>
                </button>
                <button
                  onClick={onClose}
                  className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-200/50 rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="px-5 pt-3 pb-2 flex items-center space-x-2 border-b border-[#EBE5DF] bg-white">
              <button
                onClick={() => setFilter('all')}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                  filter === 'all'
                    ? 'bg-[#5B103F] text-white shadow-sm'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilter('mutual')}
                className={`px-3 py-1 rounded-full text-xs font-medium flex items-center space-x-1 transition-all ${
                  filter === 'mutual'
                    ? 'bg-[#5B103F] text-white shadow-sm'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                <UserCheck className="w-3 h-3" />
                <span>Mutual sisters</span>
              </button>
            </div>

            {/* Conversations List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs mb-3">
                  {error}
                </div>
              )}

              {loading ? (
                <div className="flex flex-col items-center justify-center py-16 space-y-2 text-stone-400">
                  <Loader2 className="w-6 h-6 animate-spin text-[#FE6CC5]" />
                  <p className="text-xs">Opening your quiet inbox…</p>
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="text-center py-16 px-4 bg-white rounded-2xl border border-dashed border-[#EBE5DF] space-y-3">
                  <span className="text-3xl">💌</span>
                  <h3 className="font-serif text-base font-semibold text-[#5B103F]">
                    Your inbox is resting peacefully
                  </h3>
                  <p className="text-xs text-stone-500 max-w-sm mx-auto leading-relaxed">
                    Start a warm 1-on-1 discussion with mutual sisters. Your conversations are safe, private, and gentle.
                  </p>
                  <button
                    onClick={() => setActiveView('new_chat')}
                    className="inline-flex items-center space-x-1.5 px-4 py-2 bg-[#FE6CC5] text-white rounded-full text-xs font-semibold hover:bg-[#E02885] transition-colors shadow-sm shadow-rose-200/50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Start a conversation</span>
                  </button>
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const partner = conv.otherParticipant;
                  return (
                    <div
                      key={conv.id}
                      onClick={() => {
                        setSelectedConversation(conv);
                        setActiveView('chat');
                        fetchMessages(conv.id);
                      }}
                      className="flex items-center space-x-3.5 p-3.5 bg-white hover:bg-stone-50/80 rounded-2xl border border-[#EBE5DF] cursor-pointer transition-all shadow-sm hover:shadow"
                    >
                      {partner?.avatarUrl ? (
                        <img
                          src={partner.avatarUrl}
                          alt={partner.displayName}
                          className="w-11 h-11 rounded-full object-cover border border-stone-200"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-[#EFE9E4] flex items-center justify-center text-sm font-semibold text-[#2C2623]">
                          {partner?.displayName?.charAt(0) || 'S'}
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-1.5">
                            <h4 className="text-xs sm:text-sm font-semibold text-[#2C2623] truncate">
                              {partner?.displayName || 'Sister'}
                            </h4>
                            {partner?.isMutual && (
                              <span className="flex items-center space-x-0.5 text-[10px] bg-rose-50 text-[#5B103F] px-1.5 py-0.2 rounded-full font-medium border border-rose-100">
                                <Check className="w-2.5 h-2.5 text-[#FE6CC5]" />
                                <span>Mutual</span>
                              </span>
                            )}
                          </div>
                          {conv.lastMessage && (
                            <span className="text-[10px] text-stone-400">
                              {new Date(conv.lastMessage.createdAt).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-stone-500 truncate mt-0.5">
                          {conv.lastMessage?.content || 'No messages yet in this quiet thread.'}
                        </p>
                      </div>

                      {conv.unreadCount > 0 && (
                        <span className="w-2.5 h-2.5 rounded-full bg-[#FE6CC5] ring-2 ring-white"></span>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Privacy Shield Footer */}
            <div className="p-3 border-t border-[#EBE5DF] bg-stone-50 text-center text-[11px] text-stone-500 flex items-center justify-center space-x-1.5">
              <Shield className="w-3.5 h-3.5 text-[#5B103F]" />
              <span>New chats only open with mutual follows unless changed in privacy settings.</span>
            </div>
          </>
        )}

        {/* ===================== VIEW 2: NEW CHAT / MUTUAL SISTERS ===================== */}
        {activeView === 'new_chat' && (
          <>
            <div className="p-4 sm:p-5 border-b border-[#EBE5DF] bg-[#FAF7F5] flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setActiveView('inbox')}
                  className="p-1.5 text-stone-500 hover:text-stone-800 rounded-full hover:bg-stone-200"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <h2 className="font-serif text-base font-bold text-[#2C2623]">
                  Start a Conversation
                </h2>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="p-3 bg-stone-100 rounded-2xl text-xs text-stone-600 leading-relaxed border border-stone-200">
                🌱 <strong>Mutual Connections:</strong> To protect everyone from unsolicited messages, you can directly chat with sisters you mutually follow.
              </div>

              {mutualSisters.length === 0 ? (
                <div className="text-center py-12 px-4 bg-white rounded-2xl border border-dashed border-[#EBE5DF] space-y-2">
                  <span className="text-2xl">🤝</span>
                  <p className="font-serif text-sm font-semibold text-[#2C2623]">
                    No mutual connections yet
                  </p>
                  <p className="text-xs text-stone-500 max-w-xs mx-auto">
                    Follow sisters in the sanctuary feed! Once you follow each other, you can message each other directly.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {mutualSisters.map((sister) => (
                    <div
                      key={sister.userId}
                      onClick={() => startChatWithSister(sister.userId)}
                      className="flex items-center justify-between p-3.5 bg-white hover:bg-stone-50 rounded-2xl border border-[#EBE5DF] cursor-pointer transition-all shadow-sm"
                    >
                      <div className="flex items-center space-x-3">
                        {sister.avatarUrl ? (
                          <img
                            src={sister.avatarUrl}
                            alt={sister.displayName}
                            className="w-10 h-10 rounded-full object-cover border border-stone-200"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-[#EFE9E4] flex items-center justify-center text-xs font-semibold text-[#2C2623]">
                            {sister.displayName.charAt(0)}
                          </div>
                        )}
                        <div>
                          <h4 className="text-xs sm:text-sm font-semibold text-[#2C2623]">
                            {sister.displayName}
                          </h4>
                          <p className="text-[11px] text-stone-400">@{sister.username}</p>
                        </div>
                      </div>
                      <span className="text-xs text-[#FE6CC5] font-semibold hover:underline">
                        Message →
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* ===================== VIEW 3: 1-on-1 CHAT THREAD ===================== */}
        {activeView === 'chat' && selectedConversation && (
          <>
            {/* Chat Header */}
            <div className="p-3.5 sm:p-4 border-b border-[#EBE5DF] bg-white flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => {
                    setActiveView('inbox');
                    fetchConversations();
                  }}
                  className="p-1.5 text-stone-500 hover:text-stone-800 rounded-full hover:bg-stone-100"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                {selectedConversation.otherParticipant?.avatarUrl ? (
                  <img
                    src={selectedConversation.otherParticipant.avatarUrl}
                    alt={selectedConversation.otherParticipant.displayName}
                    className="w-9 h-9 rounded-full object-cover border border-stone-200"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#EFE9E4] flex items-center justify-center text-xs font-semibold text-[#2C2623]">
                    {selectedConversation.otherParticipant?.displayName?.charAt(0) || 'S'}
                  </div>
                )}
                <div>
                  <div className="flex items-center space-x-1.5">
                    <h3 className="font-semibold text-xs sm:text-sm text-[#2C2623]">
                      {selectedConversation.otherParticipant?.displayName || 'Sister'}
                    </h3>
                    <span className="w-2 h-2 rounded-full bg-[#FE6CC5] ring-2 ring-rose-100"></span>
                  </div>
                  <p className="text-[11px] text-stone-400">
                    @{selectedConversation.otherParticipant?.username || 'sister'} · Mutual Sister
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Chat Banner */}
            <div className="px-4 py-1.5 bg-rose-50/70 border-b border-rose-100 text-[11px] text-rose-800 flex items-center justify-center space-x-1.5">
              <Shield className="w-3 h-3 text-rose-600" />
              <span>This 1-on-1 conversation is private, safe, and held with care.</span>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF7F5]/50">
              {messagesLoading && messages.length === 0 ? (
                <div className="flex justify-center py-10 text-stone-400">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-12 px-4 space-y-2">
                  <span className="text-2xl">🌱</span>
                  <p className="text-xs text-stone-500">
                    You and {selectedConversation.otherParticipant?.displayName} are connected. Say hello!
                  </p>
                </div>
              ) : (
                messages.map((m) => {
                  const isHug = m.content.includes('[Hug Moment]');
                  if (isHug) {
                    return (
                      <div key={m.id} className="flex justify-center my-3">
                        <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-rose-100 text-rose-900 rounded-full text-xs font-medium border border-rose-200/80 shadow-sm animate-fade-in">
                          <span>🤗</span>
                          <span>
                            {m.isMine
                              ? 'You sent a warm hug of support'
                              : `${selectedConversation.otherParticipant?.displayName} sent you a warm hug`}
                          </span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${
                        m.isMine ? 'items-end' : 'items-start'
                      } space-y-1`}
                    >
                      <div
                        className={`max-w-[78%] p-3 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-sm ${
                          m.isMine
                            ? 'bg-gradient-to-r from-[#FE6CC5] to-[#E02885] text-white rounded-br-xs shadow-rose-200/50'
                            : 'bg-white text-[#2C2623] border border-[#EBE5DF] rounded-bl-xs'
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      </div>
                      <span className="text-[10px] text-stone-400 px-1">
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <div className="p-3 border-t border-[#EBE5DF] bg-white space-y-2">
              {error && (
                <div className="p-2 text-xs text-rose-600 bg-rose-50 rounded-xl border border-rose-200">
                  {error}
                </div>
              )}

              <form onSubmit={handleSendMessage} className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={handleSendHugSticker}
                  disabled={sending}
                  title="Send Hug Moment"
                  className="p-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-full border border-rose-200 transition-colors shrink-0"
                >
                  <span className="text-base">🤗</span>
                </button>

                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Write something warm, sister…"
                  className="flex-1 text-xs sm:text-sm px-4 py-2.5 rounded-full bg-stone-50 border border-[#EBE5DF] focus:outline-none focus:ring-2 focus:ring-[#FE6CC5]/40 text-[#2C2623]"
                />

                <button
                  type="submit"
                  disabled={sending || !messageText.trim()}
                  className="p-2.5 bg-[#FE6CC5] hover:bg-[#E02885] text-white rounded-full transition-colors disabled:opacity-50 shadow-sm shadow-rose-200/50 shrink-0"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
