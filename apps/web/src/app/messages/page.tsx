'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Search,
  Send,
  MoreHorizontal,
  Smile,
  CheckCheck,
  User,
  MessageCircle,
  Plus,
  X
} from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { toast } from '../../components/ui/Toast';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { EmojiPicker } from '../../components/ui/EmojiPicker';
import { SuggestedSisters } from '../../components/dms/SuggestedSisters';
import { realtimeDm } from '../../lib/socket';
import { timeAgo } from '../../lib/time';

interface Participant {
  id: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
  isMutual?: boolean;
}

interface MessageItem {
  id: string;
  senderId: string;
  content: string;
  createdAt: string;
  isMine: boolean;
}

interface ConversationItem {
  id: string;
  otherParticipant: Participant;
  lastMessage?: {
    content: string;
    createdAt: string;
  };
  unreadCount?: number;
  timeAgo?: string;
  /** Message-request flow: pending = waiting on the recipient, accepted = live chat */
  status?: 'accepted' | 'pending' | 'declined';
  /** True when another sister sent ME this request (I must accept to chat) */
  isPending?: boolean;
  /** True when I sent the request and it still awaits acceptance */
  isWaitingForAccept?: boolean;
}

function MessagesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, openAuthModal } = useAuthStore();

  const [activeTab, setActiveTab] = useState<'all' | 'requests'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showNewMessageModal, setShowNewMessageModal] = useState(false);
  const [messageRequests, setMessageRequests] = useState<ConversationItem[]>([]);
  const [actioningRequestId, setActioningRequestId] = useState<string | null>(null);
  const [loadingConvs, setLoadingConvs] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Keep the selected conversation id readable inside socket callbacks
  const selectedConvIdRef = useRef<string | null>(null);
  useEffect(() => {
    selectedConvIdRef.current = selectedConvId;
  }, [selectedConvId]);

  // Live conversations and messages
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [messages, setMessages] = useState<Record<string, MessageItem[]>>({});

  // Realtime: connect the DM socket while signed in and fold in incoming messages
  useEffect(() => {
    if (!isAuthenticated) return;
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('ease_bloom_token') : null;
    if (!token) return;

    realtimeDm.connect(token);

    const handleIncoming = ({ conversationId, message }: any) => {
      if (!conversationId || !message?.id) return;
      const mapped: MessageItem = {
        id: message.id,
        senderId: message.senderId,
        content: message.content,
        createdAt: new Date(message.createdAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        isMine: message.isMine,
      };
      setMessages((prev) => {
        const existing = prev[conversationId] || [];
        if (existing.some((m) => m.id === mapped.id)) return prev;
        return { ...prev, [conversationId]: [...existing, mapped] };
      });
      setConversations((prev) => {
        if (!prev.some((c) => c.id === conversationId)) {
          // Unknown conversation = a brand-new message request — refresh the list
          loadConversations();
          loadMessageRequests();
          return prev;
        }
        return prev.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                lastMessage: { content: message.content, createdAt: 'Just now' },
                timeAgo: 'Just now',
                unreadCount:
                  message.isMine || selectedConvIdRef.current === conversationId
                    ? c.unreadCount
                    : (c.unreadCount || 0) + 1,
              }
            : c,
        );
      });
    };

    realtimeDm.onNewMessage(handleIncoming);
    return () => realtimeDm.offNewMessage(handleIncoming);
  }, [isAuthenticated]);

  const loadMessageRequests = async () => {
    if (!isAuthenticated) return;
    try {
      const data = await apiRequest<any[]>('/dms/requests');
      if (Array.isArray(data)) {
        setMessageRequests(
          data.map((c) => ({
            id: c.id,
            otherParticipant: {
              id: c.otherParticipant?.id || '',
              displayName: c.otherParticipant?.displayName || 'Sister',
              username: c.otherParticipant?.username || 'member',
              avatarUrl: c.otherParticipant?.avatarUrl,
              isMutual: c.otherParticipant?.isMutual ?? false,
            },
            lastMessage: c.lastMessage
              ? {
                  content: c.lastMessage.content,
                  createdAt: timeAgo(c.lastMessage.createdAt),
                }
              : undefined,
            unreadCount: (c.unreadCount || 0) > 0 ? 1 : 0,
            timeAgo: c.lastMessageAt ? timeAgo(c.lastMessageAt) : undefined,
            status: 'pending' as const,
            isPending: true,
            isWaitingForAccept: false,
          })),
        );
      }
    } catch {
      setMessageRequests([]);
    }
  };

  const handleAcceptRequest = async (convId: string) => {
    setActioningRequestId(convId);
    try {
      await apiRequest(`/dms/conversations/${convId}/accept`, { method: 'POST' });
      setMessageRequests((prev) => prev.filter((r) => r.id !== convId));
      await loadConversations();
      setSelectedConvId(convId);
      setActiveTab('all');
    } catch {
      // keep the card so the sister can retry
    } finally {
      setActioningRequestId(null);
    }
  };

  const handleDeclineRequest = async (convId: string) => {
    setActioningRequestId(convId);
    try {
      await apiRequest(`/dms/conversations/${convId}/decline`, { method: 'POST' });
      setMessageRequests((prev) => prev.filter((r) => r.id !== convId));
      await loadConversations();
      if (selectedConvIdRef.current === convId) setSelectedConvId(null);
    } catch {
      // keep the card so the sister can retry
    } finally {
      setActioningRequestId(null);
    }
  };

  const loadConversations = async () => {
    if (!isAuthenticated) return;
    setLoadingConvs(true);
    try {
      const data = await apiRequest<any[]>('/dms/conversations');
      if (Array.isArray(data)) {
        const mapped: ConversationItem[] = data.map((c) => ({
          id: c.id,
          otherParticipant: {
            id: c.otherParticipant?.id || '',
            displayName: c.otherParticipant?.displayName || 'Sister',
            username: c.otherParticipant?.username || 'member',
            avatarUrl: c.otherParticipant?.avatarUrl,
            isMutual: c.otherParticipant?.isMutual ?? false,
          },
          lastMessage: c.lastMessage
            ? {
                content: c.lastMessage.content,
                createdAt: timeAgo(c.lastMessage.createdAt),
              }
            : undefined,
          unreadCount: c.unreadCount || 0,
          timeAgo: c.lastMessageAt ? timeAgo(c.lastMessageAt) : undefined,
          status: c.status || 'accepted',
          isPending: Boolean(c.isPending),
          isWaitingForAccept: Boolean(c.isWaitingForAccept),
        }));
        setConversations(mapped);
      }
    } catch {
      setConversations([]);
    } finally {
      setLoadingConvs(false);
    }
  };

  const loadMessages = async (convId: string) => {
    setLoadingMsgs(true);
    try {
      const data = await apiRequest<{ messages: any[] }>(`/dms/conversations/${convId}/messages`);
      if (data && Array.isArray(data.messages)) {
        const mappedMsgs: MessageItem[] = data.messages.map((m) => ({
          id: m.id,
          senderId: m.senderId,
          content: m.content,
          createdAt: new Date(m.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          isMine: m.isMine,
        }));
        setMessages((prev) => ({
          ...prev,
          [convId]: mappedMsgs,
        }));
      }
    } catch {
      // Keep existing
    } finally {
      setLoadingMsgs(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadConversations();
      loadMessageRequests();
    }
  }, [isAuthenticated]);

  // Check URL query for recipient
  useEffect(() => {
    const userParam = searchParams.get('user');
    if (userParam && isAuthenticated) {
      const existing = conversations.find(
        (c) =>
          c.otherParticipant.username.toLowerCase() === userParam.toLowerCase() ||
          c.otherParticipant.id === userParam
      );
      if (existing) {
        setSelectedConvId(existing.id);
      } else {
        // Start or get conversation via API
        apiRequest<any>('/dms/conversations', {
          method: 'POST',
          body: JSON.stringify({ recipientId: userParam }),
        })
          .then((conv) => {
            if (conv && conv.id) {
              setSelectedConvId(conv.id);
              loadConversations();
            }
          })
          .catch(() => {});
      }
    } else if (conversations.length > 0 && window.innerWidth >= 768 && !selectedConvId) {
      setSelectedConvId(conversations[0].id);
    }
  }, [searchParams, conversations, isAuthenticated]);

  useEffect(() => {
    if (selectedConvId) {
      loadMessages(selectedConvId);
    }
  }, [selectedConvId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedConvId, messages]);

  const activeConversation = conversations.find((c) => c.id === selectedConvId);
  const currentMessages = selectedConvId ? messages[selectedConvId] || [] : [];

  const startConversationWith = async (recipientId: string) => {
    setShowNewMessageModal(false);
    try {
      const conv = await apiRequest<any>('/dms/conversations', {
        method: 'POST',
        body: JSON.stringify({ recipientId }),
      });
      if (conv && conv.id) {
        await loadConversations();
        setSelectedConvId(conv.id);
      }
    } catch (err: any) {
      toast(err.message || 'Unable to open conversation.', 'error');
    }
  };

  const handleSendMessage = async () => {
    const text = messageText.trim();
    if (!text || !selectedConvId) return;
    // Request flow: no replying until the request is accepted
    const currentConv = conversations.find((c) => c.id === selectedConvId);
    if (currentConv?.isPending || currentConv?.status === 'declined') {
      toast('Accept the request before replying 🌸', 'error');
      return;
    }

    setSending(true);
    try {
      const appendMessage = (res: any) => {
        const newMsg: MessageItem = {
          id: res?.id || `msg-${Date.now()}`,
          senderId: user?.id || 'me',
          content: res?.content || text,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isMine: true,
        };
        setMessages((prev) => {
          const existing = prev[selectedConvId] || [];
          if (existing.some((m) => m.id === newMsg.id)) return prev;
          return { ...prev, [selectedConvId]: [...existing, newMsg] };
        });
        setConversations((prev) =>
          prev.map((c) =>
            c.id === selectedConvId
              ? {
                  ...c,
                  lastMessage: { content: newMsg.content, createdAt: 'Just now' },
                  timeAgo: 'Just now',
                }
              : c
          )
        );
      };

      // Prefer the realtime path (persists server-side and reaches other devices instantly)
      const viaSocket = await realtimeDm.send(selectedConvId, text);
      if (viaSocket) {
        appendMessage(viaSocket);
      } else {
        const res = await apiRequest<any>(`/dms/conversations/${selectedConvId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ content: text }),
        });
        appendMessage(res);
      }
      setMessageText('');
    } catch (err: any) {
      toast(err.message || 'Failed to send message', 'error');
    } finally {
      setSending(false);
    }
  };

  const filteredConversations =
    activeTab === 'requests'
      ? messageRequests.filter((c) => {
          if (!searchQuery.trim()) return true;
          const q = searchQuery.toLowerCase();
          return (
            c.otherParticipant.displayName.toLowerCase().includes(q) ||
            c.otherParticipant.username.toLowerCase().includes(q)
          );
        })
      : conversations.filter((c) => {
          if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            return (
              c.otherParticipant.displayName.toLowerCase().includes(q) ||
              c.otherParticipant.username.toLowerCase().includes(q)
            );
          }
          return true;
        });

  return (
    <div className="min-h-screen bg-[#FAF7F5] flex flex-col">
      {/* Top Header — hidden on phones while a chat is open (the chat has its own back arrow) */}
      <header
        className={`sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#EBE5DF] px-4 py-3 items-center justify-between ${
          selectedConvId ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="flex items-center space-x-3">
          <Link
            href="/"
            className="p-1.5 text-stone-600 hover:text-stone-900 rounded-full hover:bg-stone-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <BrandLogo variant="header" />
        </div>
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => setShowNewMessageModal(true)}
            className="px-3 py-1.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white font-semibold text-xs transition-colors flex items-center space-x-1 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New message</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 max-w-5xl w-full mx-auto grid grid-cols-1 md:grid-cols-12 bg-white md:border-x md:border-[#EBE5DF] shadow-sm overflow-hidden">
        {/* Left Column: Inbox List */}
        <div
          className={`md:col-span-5 border-r border-[#EBE5DF] flex flex-col h-[calc(100vh-65px)] ${
            selectedConvId ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Search & Tabs */}
          <div className="p-4 border-b border-[#F0ECE7] space-y-3 bg-[#FAF7F5]">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white rounded-full text-xs border border-[#EBE5DF] focus:outline-none focus:border-[#FE6CC5]"
              />
            </div>
            <div className="flex bg-[#F0ECE7] p-1 rounded-full text-xs font-semibold">
              <button
                onClick={() => setActiveTab('all')}
                className={`flex-1 py-1 rounded-full text-center transition-all ${
                  activeTab === 'all' ? 'bg-white text-[#5B103F] shadow-sm' : 'text-stone-600'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setActiveTab('requests')}
                className={`flex-1 py-1 rounded-full text-center transition-all flex items-center justify-center space-x-1 ${
                  activeTab === 'requests' ? 'bg-white text-[#5B103F] shadow-sm' : 'text-stone-600'
                }`}
              >
                <span>Requests</span>
                {messageRequests.length > 0 && (
                  <span className="w-4 h-4 rounded-full bg-[#FE6CC5] text-white text-[9px] font-bold flex items-center justify-center">
                    {messageRequests.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#F7F4F0]">
            {loadingConvs ? (
              <div className="p-8 text-center text-xs text-stone-400">
                Loading conversations...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-stone-400 space-y-3">
                <div className="w-10 h-10 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] mx-auto text-sm">
                  {activeTab === 'requests' ? '📩' : '🌸'}
                </div>
                {activeTab === 'requests' ? (
                  <>
                    <p className="text-xs font-bold text-[#2C2623]">No connect requests</p>
                    <p className="text-[11px] text-stone-500 max-w-[200px] mx-auto leading-relaxed">
                      When a sister asks to connect with you, she'll appear here for you to accept.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-xs font-bold text-[#2C2623]">No messages yet</p>
                    <p className="text-[11px] text-stone-500 max-w-[200px] mx-auto leading-relaxed">
                      Connect with a sister to start a conversation. Once she accepts, you can message each other.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowNewMessageModal(true)}
                      className="mt-1 px-3.5 py-1.5 rounded-full bg-[#FE6CC5] text-white text-xs font-semibold hover:bg-[#e855b0] transition-colors"
                    >
                      Start conversation
                    </button>
                  </>
                )}
              </div>
            ) : (
              filteredConversations.map((c) => {
                const isSelected = c.id === selectedConvId;
                return (
                  <div key={c.id}>
                    <div
                      onClick={() => setSelectedConvId(c.id)}
                      className={`p-3.5 flex items-center space-x-3 cursor-pointer transition-colors ${
                        isSelected ? 'bg-[#FFF0F7]' : 'hover:bg-[#FAF7F5]'
                      }`}
                    >
                      <div className="relative w-11 h-11 rounded-full overflow-hidden bg-stone-100 shrink-0 border border-[#EBE5DF]">
                        {c.otherParticipant.avatarUrl ? (
                          <img
                            src={c.otherParticipant.avatarUrl}
                            alt={c.otherParticipant.displayName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#FE6CC5] font-bold text-sm">
                            {c.otherParticipant.displayName.charAt(0)}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-1.5 truncate">
                            <span className="text-xs font-bold text-[#2C2623] truncate">
                              {c.otherParticipant.displayName}
                            </span>
                          </div>
                          <span className="text-[10px] text-stone-400 shrink-0 ml-1">{c.timeAgo}</span>
                        </div>
                        <p className="text-xs text-stone-500 truncate mt-0.5">
                          {c.isWaitingForAccept
                            ? 'Request sent · waiting for her to accept'
                            : c.status === 'pending'
                              ? 'Wants to connect with you'
                              : c.lastMessage?.content || 'Started a conversation'}
                        </p>
                      </div>
                      {Boolean(c.unreadCount) && (
                        <span className="w-2 h-2 rounded-full bg-[#FE6CC5] shrink-0" />
                      )}
                    </div>
                    {activeTab === 'requests' && (
                      <div className="px-3.5 pb-3 flex items-center space-x-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAcceptRequest(c.id);
                          }}
                          disabled={actioningRequestId === c.id}
                          className="flex-1 py-1.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-[11px] font-bold transition-colors disabled:opacity-50"
                        >
                          Accept
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeclineRequest(c.id);
                          }}
                          disabled={actioningRequestId === c.id}
                          className="flex-1 py-1.5 rounded-full border border-stone-200 text-stone-500 hover:bg-stone-50 text-[11px] font-bold transition-colors disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Chat Window */}
        <div
          className={`md:col-span-7 flex flex-col md:h-[calc(100vh-65px)] bg-white ${
            !selectedConvId ? 'hidden md:flex items-center justify-center' : 'flex h-[100dvh]'
          }`}
        >
          {activeConversation ? (
            <>
              {/* Chat Header */}
              <div className="p-3.5 border-b border-[#F0ECE7] flex items-center justify-between bg-white">
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => {
                      setSelectedConvId(null);
                      // Drop ?user= so the chat doesn't reopen itself
                      if (searchParams.get('user')) router.replace('/messages');
                    }}
                    aria-label="Back to messages"
                    className="p-1 text-stone-500 hover:text-stone-800 md:hidden"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div className="w-9 h-9 rounded-full overflow-hidden bg-stone-100 border border-[#EBE5DF]">
                    {activeConversation.otherParticipant.avatarUrl ? (
                      <img
                        src={activeConversation.otherParticipant.avatarUrl}
                        alt={activeConversation.otherParticipant.displayName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-xs text-[#FE6CC5]">
                        {activeConversation.otherParticipant.displayName.charAt(0)}
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-[#2C2623]">
                      {activeConversation.otherParticipant.displayName}
                    </h3>
                    <p className="text-[10px] text-stone-400">
                      @{activeConversation.otherParticipant.username}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-1">
                  {activeConversation.isPending && (
                    <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-semibold">
                      Wants to connect
                    </span>
                  )}
                  {activeConversation.isWaitingForAccept && (
                    <span className="text-[10px] bg-[#FFF0F7] text-[#5B103F] border border-[#FCE7F3] px-2 py-0.5 rounded-full font-semibold">
                      ⏳ Awaiting acceptance
                    </span>
                  )}
                </div>
              </div>

              {/* Pending request banner (recipient view) */}
              {activeConversation.isPending && (
                <div className="px-4 py-3 bg-[#FFF9FC] border-b border-[#FCE7F3] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#2C2623]">
                      {activeConversation.otherParticipant.displayName} wants to connect
                    </p>
                    <p className="text-[10px] text-stone-500">
                      Accept to start messaging each other.
                    </p>
                  </div>
                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      onClick={() => handleAcceptRequest(activeConversation.id)}
                      disabled={actioningRequestId === activeConversation.id}
                      className="px-3 py-1.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-[11px] font-bold transition-colors disabled:opacity-50"
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => handleDeclineRequest(activeConversation.id)}
                      disabled={actioningRequestId === activeConversation.id}
                      className="px-3 py-1.5 rounded-full border border-stone-200 text-stone-500 hover:bg-stone-50 text-[11px] font-bold transition-colors disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              )}

              {/* Message History */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF7F5]">
                {currentMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs leading-relaxed ${
                        m.isMine
                          ? 'bg-[#FE6CC5] text-white rounded-br-xs font-medium'
                          : 'bg-white text-stone-800 border border-[#EBE5DF] rounded-bl-xs'
                      }`}
                    >
                      <span className="whitespace-pre-wrap break-words">{m.content}</span>
                    </div>
                    <span className="text-[9px] text-stone-400 mt-1 px-1">{m.createdAt}</span>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Comprehensive Emoji Picker Popover */}
              {showEmojiPicker && (
                <div className="p-2 border-t border-[#F0ECE7] bg-[#FAF7F5]">
                  <EmojiPicker
                    onSelectEmoji={(emoji) => setMessageText((prev) => prev + emoji)}
                    onClose={() => setShowEmojiPicker(false)}
                    className="max-w-md mx-auto"
                  />
                </div>
              )}

              {/* Message Input Box — locked until a pending request is accepted */}
              {activeConversation.isWaitingForAccept ? (
                <div className="p-4 border-t border-[#F0ECE7] bg-[#FFF9FC] text-center">
                  <p className="text-xs font-semibold text-[#5B103F]">
                    Request sent to {activeConversation.otherParticipant.displayName} 🌸
                  </p>
                  <p className="text-[10px] text-stone-500 pt-0.5">
                    You can message each other as soon as she accepts.
                  </p>
                </div>
              ) : activeConversation.isPending ? (
                <div className="p-4 border-t border-[#F0ECE7] bg-[#FFF9FC] text-center">
                  <p className="text-xs font-semibold text-[#2C2623]">
                    Accept the request above to reply
                  </p>
                </div>
              ) : (
              <div className="p-3 border-t border-[#F0ECE7] bg-white flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  className="p-1.5 text-stone-400 hover:text-[#FE6CC5] transition-colors"
                >
                  <Smile className="w-5 h-5" />
                </button>
                <input
                  type="text"
                  placeholder="Write a supportive message..."
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSendMessage();
                  }}
                  className="flex-1 text-xs py-2 px-3 bg-[#FAF7F5] rounded-full border border-[#EBE5DF] focus:outline-none focus:border-[#FE6CC5]"
                />
                <button
                  type="button"
                  onClick={handleSendMessage}
                  disabled={!messageText.trim() || sending}
                  className="w-8 h-8 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] text-white flex items-center justify-center transition-all disabled:opacity-40 shrink-0"
                >
                  <Send className="w-3.5 h-3.5 fill-current ml-0.5" />
                </button>
              </div>
              )}
            </>
          ) : (
            <div className="text-center p-8 text-stone-400 space-y-2">
              <MessageCircle className="w-12 h-12 mx-auto text-stone-300" />
              <p className="text-xs font-bold text-stone-600">Select a conversation</p>
              <p className="text-[11px]">Chat gently with your community sisters</p>
            </div>
          )}
        </div>
      </div>

      {/* New Message Dialog Modal */}
      {showNewMessageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-[#EBE5DF] flex flex-col space-y-4 max-h-[85vh] overflow-hidden">
            <div className="flex items-center justify-between pb-2 border-b border-[#F0ECE7]">
              <div>
                <h3 className="font-bold text-sm text-[#2C2623]">New conversation</h3>
                <p className="text-[10px] text-stone-400">Connect with a sister to start a conversation</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewMessageModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4">
              <SuggestedSisters
                onOpenChat={(sis) => startConversationWith(sis.userId)}
                onRequestSent={loadConversations}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF7F5] flex items-center justify-center text-xs text-stone-400">
          Loading messages...
        </div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
