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
  Mic,
  Square,
  Play,
  Pause,
  Trash2,
  CheckCheck,
  User,
  ShieldCheck,
  MessageCircle,
  Plus,
  X
} from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { toast } from '../../components/ui/Toast';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { uploadMediaAsset } from '../../lib/upload';
import { EmojiPicker } from '../../components/ui/EmojiPicker';
import { SuggestedSisters } from '../../components/dms/SuggestedSisters';
import { realtimeDm } from '../../lib/socket';
import {
  pickAudioMimeType,
  buildRecordingBlob,
  audioExtension,
  isAudioMediaUrl,
} from '../../lib/audio';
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
  isAudio?: boolean;
  audioUrl?: string;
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

  const [activeTab, setActiveTab] = useState<'all' | 'mutuals' | 'requests'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showNewMessageModal, setShowNewMessageModal] = useState(false);
  const [mutualSisters, setMutualSisters] = useState<any[]>([]);
  const [messageRequests, setMessageRequests] = useState<ConversationItem[]>([]);
  const [actioningRequestId, setActioningRequestId] = useState<string | null>(null);
  const [loadingConvs, setLoadingConvs] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  // Audio voice note recording
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);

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
        isAudio: isAudioMediaUrl(message.mediaUrl),
        audioUrl: message.mediaUrl || undefined,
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
          isAudio: isAudioMediaUrl(m.mediaUrl),
          audioUrl: m.mediaUrl || undefined,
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

  const loadMutualSisters = async () => {
    try {
      const data = await apiRequest<any[]>('/users/connections/mutuals');
      if (Array.isArray(data)) {
        setMutualSisters(data);
      }
    } catch {
      setMutualSisters([]);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadConversations();
      loadMutualSisters();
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

  // Audio Recording Handlers — mime type picked from what this browser truly supports
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mimeType = pickAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        // Never force 'audio/webm' — iOS Safari records MP4/AAC and a mislabelled
        // blob uploads unplayable for everyone (bug caught by client).
        const audioBlob = buildRecordingBlob(audioChunksRef.current, recorder);
        setRecordedAudioBlob(audioBlob);
        const reader = new FileReader();
        reader.onloadend = () => {
          setAudioUrl(reader.result as string);
        };
        reader.readAsDataURL(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      toast('Microphone access is required for voice messages.', 'error');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    }
  };

  const playVoiceNote = (id: string, url: string) => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
    }
    if (playingAudioId === id) {
      setPlayingAudioId(null);
      return;
    }
    const audio = new Audio(url);
    audioElementRef.current = audio;
    audio.onended = () => setPlayingAudioId(null);
    audio.play();
    setPlayingAudioId(id);
  };

  const handleSendMessage = async () => {
    if (!messageText.trim() && !audioUrl && !recordedAudioBlob) return;
    if (!selectedConvId) return;
    // Request flow: I can't talk in a pending conversation I did *not* create,
    // and my own outbound request stays restricted until accepted.
    const currentConv = conversations.find((c) => c.id === selectedConvId);
    if (currentConv?.isPending || currentConv?.status === 'declined') {
      toast('Accept the message request before replying 🌸', 'error');
      return;
    }

    setSending(true);
    let finalAudioUrl: string | undefined = audioUrl || undefined;
    let audioFileExtension: string | null = null;
    if (recordedAudioBlob) {
      audioFileExtension = audioExtension(recordedAudioBlob.type);
      try {
        finalAudioUrl = await uploadMediaAsset(
          recordedAudioBlob,
          'audio',
          `voice-note-${Date.now()}.${audioFileExtension}`,
        );
      } catch (e) {
        console.warn('Audio upload fallback', e);
      }
    }
    const mediaUrlForPayload = finalAudioUrl?.startsWith('data:') ? undefined : finalAudioUrl;
    if (finalAudioUrl?.startsWith('data:')) {
      toast('Voice note is too large to send right now. Please try a shorter recording.', 'error');
      setSending(false);
      return;
    }

    try {
      const payload: any = {
        content: messageText.trim() || (finalAudioUrl ? '🎙️ Voice note' : '🌸'),
      };
      if (mediaUrlForPayload) {
        payload.mediaUrl = mediaUrlForPayload;
      }

      const appendMessage = (res: any) => {
        const newMsg: MessageItem = {
          id: res?.id || `msg-${Date.now()}`,
          senderId: user?.id || 'me',
          content: res?.content || payload.content,
          isAudio: isAudioMediaUrl(mediaUrlForPayload),
          audioUrl: mediaUrlForPayload,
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
                    content: newMsg.content,
                    createdAt: 'Just now',
                  },
                  timeAgo: 'Just now',
                }
              : c
          )
        );
      };

      // Prefer the realtime path (persists server-side and reaches other devices instantly)
      const viaSocket = await realtimeDm.send(selectedConvId, payload.content, mediaUrlForPayload);
      if (viaSocket) {
        appendMessage(viaSocket);
      } else {
        const res = await apiRequest<any>(`/dms/conversations/${selectedConvId}/messages`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        appendMessage(res);
      }
    } catch (err: any) {
      toast(err.message || 'Failed to send message', 'error');
    } finally {
      setSending(false);
      setMessageText('');
      setAudioUrl(null);
      setRecordedAudioBlob(null);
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
          if (activeTab === 'mutuals' && !c.otherParticipant.isMutual) return false;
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
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#EBE5DF] px-4 py-3 flex items-center justify-between">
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
                onClick={() => setActiveTab('mutuals')}
                className={`flex-1 py-1 rounded-full text-center transition-all ${
                  activeTab === 'mutuals' ? 'bg-white text-[#5B103F] shadow-sm' : 'text-stone-600'
                }`}
              >
                Mutual sisters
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
                    <p className="text-xs font-bold text-[#2C2623]">No message requests</p>
                    <p className="text-[11px] text-stone-500 max-w-[200px] mx-auto leading-relaxed">
                      New message requests from sisters will appear here for you to accept or decline.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-xs font-bold text-[#2C2623]">No messages yet</p>
                    <p className="text-[11px] text-stone-500 max-w-[200px] mx-auto leading-relaxed">
                      Connect with a sister to start a conversation. Follow each other and your chat opens up.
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
                            {c.otherParticipant.isMutual && (
                              <span className="px-1.5 py-0.2 text-[9px] bg-emerald-50 text-emerald-700 font-semibold rounded-full border border-emerald-200">
                                Mutual
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-stone-400 shrink-0 ml-1">{c.timeAgo}</span>
                        </div>
                        <p className="text-xs text-stone-500 truncate mt-0.5">
                          {c.status === 'pending'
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

          {/* Show my own pending requests too, under the inbox list */}
          {activeTab === 'all' &&
            conversations.some((c) => c.isWaitingForAccept) && (
              <div className="px-3.5 py-2.5 border-t border-[#F0ECE7] bg-[#FFF9FC]">
                <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wide pb-2">
                  Sent requests awaiting acceptance
                </p>
                <div className="space-y-2">
                  {conversations
                    .filter((c) => c.isWaitingForAccept)
                    .slice(0, 3)
                    .map((c) => (
                      <div key={c.id} className="flex items-center space-x-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#FFF0F7] border border-[#FCE7F3] flex items-center justify-center text-xs font-bold text-[#5B103F] overflow-hidden shrink-0">
                          {c.otherParticipant.avatarUrl ? (
                            <img src={c.otherParticipant.avatarUrl} alt={c.otherParticipant.displayName} className="w-full h-full object-cover" />
                          ) : (
                            c.otherParticipant.displayName.charAt(0)
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-bold text-[#2C2623] truncate">
                            {c.otherParticipant.displayName}
                          </p>
                          <p className="text-[10px] text-stone-400">Request sent · awaiting acceptance</p>
                        </div>
                        <span className="text-[10px] text-amber-500 font-semibold shrink-0">⏳ Pending</span>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Chat Window */}
        <div
          className={`md:col-span-7 flex flex-col h-[calc(100vh-65px)] bg-white ${
            !selectedConvId ? 'hidden md:flex items-center justify-center' : 'flex'
          }`}
        >
          {activeConversation ? (
            <>
              {/* Chat Header */}
              <div className="p-3.5 border-b border-[#F0ECE7] flex items-center justify-between bg-white">
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => setSelectedConvId(null)}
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
                  {activeConversation.otherParticipant.isMutual && (
                    <span className="text-[10px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100 font-semibold flex items-center space-x-1">
                      <ShieldCheck className="w-3 h-3" />
                      <span>Safe Chat</span>
                    </span>
                  )}
                  {activeConversation.isPending && (
                    <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-semibold">
                      Message request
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
                      Accept the request to see future messages and reply.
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
                      {m.isAudio && m.audioUrl ? (
                        <div className="flex items-center space-x-2 py-1">
                          <button
                            onClick={() => playVoiceNote(m.id, m.audioUrl!)}
                            className={`w-7 h-7 rounded-full flex items-center justify-center shadow-xs ${
                              m.isMine ? 'bg-white text-[#FE6CC5]' : 'bg-[#FE6CC5] text-white'
                            }`}
                          >
                            {playingAudioId === m.id ? (
                              <Pause className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                            )}
                          </button>
                          <span className="text-xs font-bold">Voice message</span>
                        </div>
                      ) : (
                        <span>{m.content}</span>
                      )}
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

              {/* Voice Note Recording Card */}
              {isRecording && (
                <div className="p-3 bg-rose-50 border-t border-rose-200 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                    <span className="text-xs font-bold text-rose-700">
                      Recording voice note... {recordingSeconds}s
                    </span>
                  </div>
                  <button
                    onClick={stopRecording}
                    className="px-3 py-1 bg-rose-600 text-white rounded-full text-xs font-bold flex items-center space-x-1"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Done</span>
                  </button>
                </div>
              )}

              {audioUrl && !isRecording && (
                <div className="p-2.5 bg-[#FFF0F7] border-t border-[#FDE1EF] flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="font-bold text-[#5B103F]">Voice note ready to send</span>
                  </div>
                  <button
                    onClick={() => {
                      setAudioUrl(null);
                      setRecordedAudioBlob(null);
                    }}
                    className="p-1 text-stone-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Message Input Box — locked until a pending request is accepted */}
              {activeConversation.isWaitingForAccept ? (
                <div className="p-4 border-t border-[#F0ECE7] bg-[#FFF9FC] text-center">
                  <p className="text-xs font-semibold text-[#5B103F]">
                    Request sent to {activeConversation.otherParticipant.displayName} 🌸
                  </p>
                  <p className="text-[10px] text-stone-500 pt-0.5">
                    She can reply once she accepts your message request.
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
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : startRecording}
                  className={`p-1.5 transition-colors ${
                    isRecording ? 'text-rose-600 animate-pulse' : 'text-stone-400 hover:text-[#FE6CC5]'
                  }`}
                  title="Voice note"
                >
                  <Mic className="w-5 h-5" />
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
                  disabled={!messageText.trim() && !audioUrl}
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
              {mutualSisters.length === 0 ? (
                <div className="pt-2 text-center space-y-2">
                  <div className="w-10 h-10 rounded-full bg-[#FFF0F7] flex items-center justify-center text-[#FE6CC5] mx-auto text-sm">
                    🌸
                  </div>
                  <p className="text-xs font-bold text-[#2C2623]">No mutual sisters yet</p>
                  <p className="text-[11px] text-stone-500 max-w-[240px] mx-auto leading-relaxed">
                    To keep things safe, you can message sisters once you follow each other. Say hello by following someone below.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 px-1">
                  Your mutual sisters
                </p>
                {mutualSisters.map((sis) => (
                  <button
                    key={sis.userId}
                    type="button"
                    onClick={() => startConversationWith(sis.userId)}
                    className="w-full p-2.5 rounded-2xl hover:bg-[#FAF7F5] border border-[#EBE5DF] flex items-center space-x-3 text-left transition-colors"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#FFF0F7] overflow-hidden flex items-center justify-center text-xs font-bold text-[#FE6CC5] shrink-0 border border-[#EBE5DF]">
                      {sis.avatarUrl ? (
                        <img src={sis.avatarUrl} alt={sis.displayName} className="w-full h-full object-cover" />
                      ) : (
                        sis.displayName.charAt(0)
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[#2C2623] truncate">{sis.displayName}</p>
                      <p className="text-[10px] text-stone-400 truncate">@{sis.username}</p>
                    </div>
                  </button>
                ))}
                </div>
              )}
              <SuggestedSisters onBecameMutual={loadMutualSisters} />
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
