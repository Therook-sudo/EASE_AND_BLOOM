'use client';

import React, { useState, useEffect, useLayoutEffect, useRef, Suspense } from 'react';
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
  X,
  Image as ImageIcon,
  Trash2
} from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { toast } from '../../components/ui/Toast';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { EmojiPicker } from '../../components/ui/EmojiPicker';
import { SuggestedSisters } from '../../components/dms/SuggestedSisters';
import { ReportContentModal, BlockSisterModal } from '../../components/modals/SafetyModals';
import AuthModal from '../../components/auth/AuthModal';
import { realtimeDm } from '../../lib/socket';
import { timeAgo } from '../../lib/time';
import { uploadMediaAsset } from '../../lib/upload';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { BunnyLoader } from '../../components/ui/BunnyLoader';
import { notifyMessagesRead } from '../../lib/useUnreadMessages';
import { RichText } from '../../components/feed/RichText';

// Layout effect in the browser (scroll before paint, no flicker), plain effect during SSR
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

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
  mediaUrl?: string | null;
  createdAt: string;
  isMine: boolean;
}

interface ConversationItem {
  id: string;
  otherParticipant: Participant;
  lastMessage?: {
    content: string;
    mediaUrl?: string | null;
    createdAt: string;
  };
  unreadCount?: number;
  timeAgo?: string;
}

/** The inbox preview for a message that may be a photo with or without words. */
function previewText(content?: string | null, mediaUrl?: string | null) {
  const text = (content || '').trim();
  if (text) return text;
  return mediaUrl ? '📷 Photo' : 'Begin a conversation';
}

/** A soft "bunny is hopping over" placeholder while a chat loads. */

/** A sister asking to follow me. Accepting connects us so we can message. */
interface FollowRequest {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
  requestedAt: string;
}

function MessagesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, openAuthModal } = useAuthStore();

  const [activeTab, setActiveTab] = useState<'all' | 'requests'>(
    searchParams.get('tab') === 'requests' ? 'requests' : 'all',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [attachedImage, setAttachedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showNewMessageModal, setShowNewMessageModal] = useState(false);
  const [followRequests, setFollowRequests] = useState<FollowRequest[]>([]);
  const [chatMenuOpen, setChatMenuOpen] = useState(false);
  const [chatSafety, setChatSafety] = useState<'report' | 'block' | null>(null);
  const [actioningRequestId, setActioningRequestId] = useState<string | null>(null);
  const [loadingConvs, setLoadingConvs] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const messageListRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  // Whether the chat is scrolled to (or very near) the newest message
  const nearBottomRef = useRef(true);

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
        mediaUrl: message.mediaUrl,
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
          // Unknown conversation = a new chat started by her — refresh the list
          loadConversations();
          return prev;
        }
        return prev.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                lastMessage: {
                  content: previewText(message.content, message.mediaUrl),
                  mediaUrl: message.mediaUrl,
                  createdAt: 'Just now',
                },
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

  const loadFollowRequests = async () => {
    if (!isAuthenticated) return;
    try {
      const data = await apiRequest<FollowRequest[]>('/users/follow-requests');
      setFollowRequests(Array.isArray(data) ? data : []);
    } catch {
      setFollowRequests([]);
    }
  };

  /** Accept: we're connected, so open a chat with her straight away */
  const handleAcceptRequest = async (req: FollowRequest) => {
    setActioningRequestId(req.userId);
    try {
      await apiRequest(`/users/${req.userId}/follow-request/accept`, { method: 'POST' });
      setFollowRequests((prev) => prev.filter((r) => r.userId !== req.userId));
      toast(`You and ${req.displayName} are connected`, 'success');
      setActiveTab('all');
      await startConversationWith(req.userId);
    } catch (err: any) {
      toast(err.message || 'Could not accept right now.', 'error');
    } finally {
      setActioningRequestId(null);
    }
  };

  /** Not now: the request closes quietly. She isn't told. */
  const handleNotNow = async (req: FollowRequest) => {
    setActioningRequestId(req.userId);
    try {
      await apiRequest(`/users/${req.userId}/follow-request/decline`, { method: 'POST' });
      setFollowRequests((prev) => prev.filter((r) => r.userId !== req.userId));
    } catch (err: any) {
      toast(err.message || 'Could not update right now.', 'error');
    } finally {
      setActioningRequestId(null);
    }
  };

  const loadConversations = async (silent = false) => {
    if (!isAuthenticated) return;
    if (!silent) setLoadingConvs(true);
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
                mediaUrl: c.lastMessage.mediaUrl,
                createdAt: timeAgo(c.lastMessage.createdAt),
              }
            : undefined,
          unreadCount: c.unreadCount || 0,
          timeAgo: c.lastMessageAt ? timeAgo(c.lastMessageAt) : undefined,
        }));
        setConversations(mapped);
      }
    } catch {
      if (!silent) setConversations([]);
    } finally {
      if (!silent) setLoadingConvs(false);
    }
  };

  const loadMessages = async (convId: string, silent = false) => {
    if (!silent) setLoadingMsgs(true);
    try {
      const data = await apiRequest<{ messages: any[] }>(`/dms/conversations/${convId}/messages`);
      if (data && Array.isArray(data.messages)) {
        const mappedMsgs: MessageItem[] = data.messages.map((m) => ({
          id: m.id,
          senderId: m.senderId,
          content: m.content,
          mediaUrl: m.mediaUrl,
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
        // Opening a chat marks it read on the server: clear the nav dot now
        notifyMessagesRead();
      }
    } catch {
      // Keep existing
    } finally {
      if (!silent) setLoadingMsgs(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadConversations();
      loadFollowRequests();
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
          .catch((err: any) => {
            // Not connected yet: say why, and don't keep retrying
            toast(err.message || 'Unable to open conversation.', 'error');
            router.replace('/messages');
          });
      }
    } else if (conversations.length > 0 && window.innerWidth >= 768 && !selectedConvId) {
      setSelectedConvId(conversations[0].id);
    }
  }, [searchParams, conversations, isAuthenticated]);

  useEffect(() => {
    if (selectedConvId) {
      loadMessages(selectedConvId);
    }
    // A photo picked in one chat should not follow her into another
    setAttachedImage(null);
    setImagePreview(null);
  }, [selectedConvId]);

  // iPhone home-screen apps resume instead of reloading: refresh the inbox and
  // the open chat when she returns (the socket already covers live arrivals).
  useRefreshOnReturn(
    () => {
      void loadConversations(true);
      if (selectedConvIdRef.current) void loadMessages(selectedConvIdRef.current, true);
    },
    { enabled: isAuthenticated, intervalMs: 20_000 },
  );

  const activeConversation = conversations.find((c) => c.id === selectedConvId);
  const currentMessages = selectedConvId ? messages[selectedConvId] || [] : [];

  // Only pull the chat to the bottom when it opens, when she sends, or when a
  // new message lands while she is already at the bottom. Someone scrolled up
  // reading older messages stays where she is. Scrolls the list itself, never
  // the page, so the screen around the chat does not move.
  const lastScrollConvRef = useRef<string | null>(null);
  const lastMessageCountRef = useRef(0);
  useIsomorphicLayoutEffect(() => {
    const list = messageListRef.current;
    if (!list) return;
    const count = currentMessages.length;
    const switched = lastScrollConvRef.current !== selectedConvId;
    const grew = count > lastMessageCountRef.current;
    lastScrollConvRef.current = selectedConvId;
    lastMessageCountRef.current = count;
    if (switched || (grew && (nearBottomRef.current || currentMessages[count - 1]?.isMine))) {
      list.scrollTop = list.scrollHeight;
      nearBottomRef.current = true;
    }
  }, [selectedConvId, currentMessages]);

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

  const handlePickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please choose a photo (JPEG, PNG or WebP).', 'error');
      return;
    }
    setAttachedImage(file);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
    // Allow choosing the same file again after removing it
    e.target.value = '';
  };

  const clearAttachedImage = () => {
    setAttachedImage(null);
    setImagePreview(null);
  };

  const handleSendMessage = async () => {
    const text = messageText.trim();
    if ((!text && !attachedImage) || !selectedConvId || sending) return;
    setSending(true);
    try {
      // A photo is uploaded first, then sent with any caption she added
      let mediaUrl: string | null = null;
      if (attachedImage) {
        mediaUrl = await uploadMediaAsset(attachedImage, 'messages');
      }

      const appendMessage = (res: any) => {
        const newMsg: MessageItem = {
          id: res?.id || `msg-${Date.now()}`,
          senderId: user?.id || 'me',
          content: res?.content ?? text,
          mediaUrl: res?.mediaUrl ?? mediaUrl,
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
                  lastMessage: {
                    content: previewText(newMsg.content, newMsg.mediaUrl),
                    mediaUrl: newMsg.mediaUrl,
                    createdAt: 'Just now',
                  },
                  timeAgo: 'Just now',
                }
              : c
          )
        );
      };

      // Prefer the realtime path (persists server-side and reaches other devices instantly)
      const viaSocket = await realtimeDm.send(selectedConvId, text, mediaUrl);
      if (viaSocket) {
        appendMessage(viaSocket);
      } else {
        const res = await apiRequest<any>(`/dms/conversations/${selectedConvId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ content: text, mediaUrl }),
        });
        appendMessage(res);
      }
      setMessageText('');
      clearAttachedImage();
    } catch (err: any) {
      toast(err.message || 'Failed to send message', 'error');
    } finally {
      setSending(false);
    }
  };

  const matches = (name: string, handle: string) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return name.toLowerCase().includes(q) || handle.toLowerCase().includes(q);
  };
  const filteredConversations = conversations.filter((c) =>
    matches(c.otherParticipant.displayName, c.otherParticipant.username),
  );
  const filteredRequests = followRequests.filter((r) => matches(r.displayName, r.username));

  // Signed-out visitors can read the feed, but messaging is for members only.
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAF7F5] flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-[#EBE5DF] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Link
              href="/"
              className="p-1.5 text-stone-600 hover:text-stone-900 rounded-full hover:bg-stone-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <BrandLogo variant="header" />
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-[#EBE5DF] shadow-sm text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#FFF0F7] text-[#C2185B] flex items-center justify-center mx-auto">
              <MessageCircle className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-serif text-2xl font-bold text-[#292524]">Sign in to send messages</h1>
              <p className="text-sm text-[#78716C] leading-relaxed">
                Messages are private between members. Join free to reply, connect with sisters,
                and keep the conversation going.
              </p>
            </div>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => openAuthModal('register')}
                className="w-full py-3 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-sm font-bold transition-colors"
              >
                Create a free account
              </button>
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="w-full py-3 rounded-full border border-[#EBE5DF] bg-white text-[#2C2623] text-sm font-bold hover:bg-[#FAF7F5] transition-colors"
              >
                I already have an account
              </button>
            </div>
            <Link href="/" className="inline-block text-xs font-semibold text-stone-500 hover:text-[#C2185B]">
              Keep reading posts instead
            </Link>
          </div>
        </main>

        <AuthModal />
      </div>
    );
  }

  return (
    // Fixed to the visible screen height so only the inbox and chat lists scroll;
    // the page itself never scrolls, which stops the chat shifting on phones.
    <div className="h-[100dvh] overflow-hidden bg-[#FAF7F5] flex flex-col">
      {/* Top Header — hidden on phones while a chat is open (the chat has its own back arrow) */}
      <header
        className={`sticky top-0 z-30 bg-white border-b border-[#EBE5DF] px-4 py-3 items-center justify-between ${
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
      <div className="flex-1 min-h-0 max-w-5xl w-full mx-auto grid grid-cols-1 grid-rows-1 md:grid-cols-12 bg-white md:border-x md:border-[#EBE5DF] shadow-sm overflow-hidden">
        {/* Left Column: Inbox List */}
        <div
          className={`md:col-span-5 border-r border-[#EBE5DF] flex-col min-h-0 ${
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
                {followRequests.length > 0 && (
                  <span className="w-4 h-4 rounded-full bg-[#FE6CC5] text-white text-[9px] font-bold flex items-center justify-center">
                    {followRequests.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#F7F4F0]">
            {activeTab === 'requests' ? (
              filteredRequests.length === 0 ? (
                <div className="p-8 text-center text-stone-400 space-y-3">
                  <div className="w-10 h-10 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] mx-auto text-sm">
                    📩
                  </div>
                  <p className="text-xs font-bold text-[#2C2623]">No follow requests</p>
                  <p className="text-[11px] text-stone-500 max-w-[200px] mx-auto leading-relaxed">
                    When a sister asks to follow you, she'll appear here.
                  </p>
                </div>
              ) : (
                filteredRequests.map((r) => (
                  <div key={r.userId} className="p-3.5 space-y-2.5">
                    <Link href={`/u/${r.username}`} className="flex items-center space-x-3">
                      <div className="w-11 h-11 rounded-full overflow-hidden bg-stone-100 shrink-0 border border-[#EBE5DF]">
                        {r.avatarUrl ? (
                          <img src={r.avatarUrl} alt={r.displayName} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#FE6CC5] font-bold text-sm">
                            {r.displayName.charAt(0)}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#2C2623] truncate">{r.displayName}</span>
                          <span className="text-[10px] text-stone-400 shrink-0 ml-1">{timeAgo(r.requestedAt)}</span>
                        </div>
                        <p className="text-xs text-stone-500 truncate mt-0.5">Wants to follow you</p>
                      </div>
                    </Link>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleAcceptRequest(r)}
                        disabled={actioningRequestId === r.userId}
                        className="flex-1 py-1.5 rounded-full bg-[#FE6CC5] hover:bg-[#e855b0] text-white text-[11px] font-bold transition-colors disabled:opacity-50"
                      >
                        Accept
                      </button>
                      <button
                        onClick={() => handleNotNow(r)}
                        disabled={actioningRequestId === r.userId}
                        className="flex-1 py-1.5 rounded-full border border-stone-200 text-stone-500 hover:bg-stone-50 text-[11px] font-bold transition-colors disabled:opacity-50"
                      >
                        Not now
                      </button>
                    </div>
                  </div>
                ))
              )
            ) : loadingConvs && filteredConversations.length === 0 ? (
              <div className="p-3.5 space-y-4 animate-pulse">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center space-x-3">
                    <div className="w-11 h-11 rounded-full bg-[#F0ECE7] shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-2.5 w-1/3 bg-[#F0ECE7] rounded-full" />
                      <div className="h-2 w-2/3 bg-[#F7F4F0] rounded-full" />
                    </div>
                  </div>
                ))}
                <BunnyLoader label="Bunny is fetching your conversations…" />
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-stone-400 space-y-3">
                <div className="w-10 h-10 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] mx-auto text-sm">
                  🌸
                </div>
                <p className="text-xs font-bold text-[#2C2623]">No messages yet</p>
                <p className="text-[11px] text-stone-500 max-w-[200px] mx-auto leading-relaxed">
                  Follow a sister to start a conversation. Once she accepts, you can message each other.
                </p>
                <button
                  type="button"
                  onClick={() => setShowNewMessageModal(true)}
                  className="mt-1 px-3.5 py-1.5 rounded-full bg-[#FE6CC5] text-white text-xs font-semibold hover:bg-[#e855b0] transition-colors"
                >
                  Start conversation
                </button>
              </div>
            ) : (
              filteredConversations.map((c) => {
                const isSelected = c.id === selectedConvId;
                return (
                  <div
                    key={c.id}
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
                        <span className="text-xs font-bold text-[#2C2623] truncate">
                          {c.otherParticipant.displayName}
                        </span>
                        <span className="text-[10px] text-stone-400 shrink-0 ml-1">{c.timeAgo}</span>
                      </div>
                      <p className="text-xs text-stone-500 truncate mt-0.5">
                        {previewText(c.lastMessage?.content, c.lastMessage?.mediaUrl)}
                      </p>
                    </div>
                    {Boolean(c.unreadCount) && (
                      <span className="w-2 h-2 rounded-full bg-[#FE6CC5] shrink-0" />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Chat Window */}
        <div
          className={`md:col-span-7 flex-col min-h-0 bg-white ${
            !selectedConvId ? 'hidden md:flex items-center justify-center' : 'flex'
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
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setChatMenuOpen((o) => !o)}
                    className="p-1.5 text-stone-500 hover:text-stone-800 rounded-full hover:bg-stone-100"
                    aria-label="Chat options"
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                  {chatMenuOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setChatMenuOpen(false)} />
                      <div className="absolute right-0 mt-1 w-48 z-20 bg-white border border-[#EBE5DF] rounded-2xl shadow-lg p-1.5">
                        <Link
                          href={`/u/${activeConversation.otherParticipant.username}`}
                          className="block px-3 py-2 rounded-xl text-xs font-semibold text-[#2C2623] hover:bg-[#FAF7F5]"
                        >
                          View profile
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setChatMenuOpen(false);
                            setChatSafety('block');
                          }}
                          className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#2C2623] hover:bg-[#FAF7F5]"
                        >
                          Block {activeConversation.otherParticipant.displayName}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setChatMenuOpen(false);
                            setChatSafety('report');
                          }}
                          className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#D12B58] hover:bg-rose-50"
                        >
                          Report {activeConversation.otherParticipant.displayName}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Message History */}
              <div
                ref={messageListRef}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
                }}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3 bg-[#FAF7F5]"
              >
                {loadingMsgs && currentMessages.length === 0 ? (
                  <div className="pt-2">
                    <BunnyLoader label="Bunny is hopping over with your messages…" />
                    <div className="space-y-3 animate-pulse mt-3">
                      <div className="h-9 w-3/5 bg-white rounded-2xl border border-[#EBE5DF]" />
                      <div className="h-9 w-2/5 bg-[#FCE4EF] rounded-2xl ml-auto" />
                      <div className="h-9 w-1/2 bg-white rounded-2xl border border-[#EBE5DF]" />
                    </div>
                  </div>
                ) : (
                  currentMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[78%] overflow-hidden rounded-2xl text-xs shadow-xs leading-relaxed ${
                          m.content ? 'px-3.5 py-2.5' : 'p-1.5'
                        } ${
                          m.isMine
                            ? 'bg-[#FE6CC5] text-white rounded-br-xs font-medium'
                            : 'bg-white text-stone-800 border border-[#EBE5DF] rounded-bl-xs'
                        }`}
                      >
                        {m.mediaUrl && (
                          <img
                            src={m.mediaUrl}
                            alt="Shared photo"
                            className="block max-h-64 w-auto max-w-full rounded-xl object-contain"
                          />
                        )}
                        {m.content && (
                          <RichText
                            as="span"
                            text={m.content}
                            className={`block whitespace-pre-wrap ${m.mediaUrl ? 'mt-1.5' : ''}`}
                            linkClassName={
                              m.isMine
                                ? 'text-white underline underline-offset-2'
                                : 'text-[#C2187A] underline underline-offset-2'
                            }
                          />
                        )}
                      </div>
                      <span className="text-[9px] text-stone-400 mt-1 px-1">{m.createdAt}</span>
                    </div>
                  ))
                )}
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

              {/* Message Input Box */}
              <div className="p-3 border-t border-[#F0ECE7] bg-white space-y-2">
                {imagePreview && (
                  <div className="flex items-center justify-between p-1.5 pl-2 bg-[#FAF7F5] border border-[#EBE5DF] rounded-2xl">
                    <div className="flex items-center space-x-2 min-w-0">
                      <img
                        src={imagePreview}
                        alt="Photo ready to send"
                        className="w-10 h-10 rounded-xl object-cover border border-stone-200"
                      />
                      <p className="text-[11px] font-semibold text-[#2C2623] truncate">
                        Photo ready to send
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={clearAttachedImage}
                      aria-label="Remove photo"
                      className="p-1.5 text-stone-400 hover:text-rose-600 rounded-full shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="flex items-center space-x-2">
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePickImage}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    className={`p-1.5 transition-colors ${
                      attachedImage ? 'text-[#FE6CC5]' : 'text-stone-400 hover:text-[#FE6CC5]'
                    }`}
                    title="Send a photo"
                    aria-label="Attach a photo"
                  >
                    <ImageIcon className="w-5 h-5" />
                  </button>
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
                    disabled={(!messageText.trim() && !attachedImage) || sending}
                    className="w-8 h-8 rounded-full bg-[#FE6CC5] hover:bg-[#E02885] text-white flex items-center justify-center transition-all disabled:opacity-40 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5 fill-current ml-0.5" />
                  </button>
                </div>
              </div>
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

      {/* Report or block from a chat */}
      <ReportContentModal
        isOpen={chatSafety === 'report'}
        onClose={() => setChatSafety(null)}
        targetType="user"
        targetId={activeConversation?.otherParticipant.id}
        authorDisplayName={activeConversation?.otherParticipant.displayName}
      />
      <BlockSisterModal
        isOpen={chatSafety === 'block'}
        onClose={() => setChatSafety(null)}
        targetUserId={activeConversation?.otherParticipant.id}
        targetDisplayName={activeConversation?.otherParticipant.displayName}
        onBlocked={() => {
          setSelectedConvId(null);
          if (searchParams.get('user')) router.replace('/messages');
          loadConversations();
        }}
      />

      {/* New Message Dialog Modal */}
      {showNewMessageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-[#EBE5DF] flex flex-col space-y-4 max-h-[85vh] overflow-hidden">
            <div className="flex items-center justify-between pb-2 border-b border-[#F0ECE7]">
              <div>
                <h3 className="font-bold text-sm text-[#2C2623]">New conversation</h3>
                <p className="text-[10px] text-stone-400">Follow a sister. Once she accepts, you can message each other.</p>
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
                onRequestSent={loadFollowRequests}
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
        <div className="min-h-screen bg-[#FAF7F5] flex flex-col items-center justify-center gap-3">
          <div className="text-4xl animate-bounce" aria-hidden="true">🐰</div>
          <p className="text-xs text-stone-400">Bunny is fetching your conversations…</p>
        </div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
