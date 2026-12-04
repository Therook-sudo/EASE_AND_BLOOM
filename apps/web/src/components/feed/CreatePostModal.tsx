'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Image as ImageIcon,
  BarChart2,
  Smile,
  Mic,
  Square,
  Play,
  Pause,
  Trash2,
  Plus,
  Check,
  Upload,
  BookOpen,
  AtSign
} from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';
import { toast } from '../ui/Toast';
import { uploadMediaAsset } from '../../lib/upload';
import { EmojiPicker } from '../ui/EmojiPicker';
import { pickAudioMimeType, buildRecordingBlob, audioExtension } from '../../lib/audio';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';
import { challengeFor } from '../../lib/challengeTask';

/** Matches the server limit (and the edit form). Ndidi asked for more than 500. */
const POST_MAX_LENGTH = 2000;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onPostCreated: (newPost: any) => void;
  /** Post into this community (when the composer is opened from a community page). */
  communityId?: string;
  /** Opened from the challenge's "Write my post": this post counts for that day's task. */
  challenge?: { day: number; title: string; part?: number | null; partsTotal?: number | null };
}

interface MentionSister {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
}

export default function CreatePostModal({ isOpen, onClose, onPostCreated, communityId, challenge }: Props) {
  const { user } = useAuthStore();

  const [content, setContent] = useState('');
  const [contentWarning, setContentWarning] = useState<string>('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [attachedBook, setAttachedBook] = useState<File | null>(null);
  const [showPollBuilder, setShowPollBuilder] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // @mention picker: typing "@" suggests sisters to tag
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStart, setMentionStart] = useState<number | null>(null);
  const [mentionResults, setMentionResults] = useState<MentionSister[]>([]);
  const [mentionLoading, setMentionLoading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (mentionQuery === null) {
      setMentionResults([]);
      return;
    }
    let cancelled = false;
    setMentionLoading(true);
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ limit: '5' });
      if (mentionQuery) params.set('q', mentionQuery);
      apiRequest<MentionSister[]>(`/users/connections/suggestions?${params.toString()}`)
        .then((data) => {
          if (!cancelled) setMentionResults(Array.isArray(data) ? data.slice(0, 5) : []);
        })
        .catch(() => {
          if (!cancelled) setMentionResults([]);
        })
        .finally(() => {
          if (!cancelled) setMentionLoading(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mentionQuery]);

  /** Work out whether the caret is inside an unfinished @username. */
  const syncMention = (value: string, caret: number | null) => {
    const pos = caret ?? value.length;
    const match = value.slice(0, pos).match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
    if (match) {
      setMentionStart(pos - match[1].length - 1);
      setMentionQuery(match[1]);
    } else {
      setMentionStart(null);
      setMentionQuery(null);
    }
  };

  const insertMention = (sister: MentionSister) => {
    if (mentionStart === null) return;
    const el = textareaRef.current;
    const caret = el?.selectionStart ?? content.length;
    const next = `${content.slice(0, mentionStart)}@${sister.username} ${content.slice(caret)}`.slice(0, POST_MAX_LENGTH);
    setContent(next);
    setMentionStart(null);
    setMentionQuery(null);
    setMentionResults([]);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const pos = Math.min(next.length, mentionStart + sister.username.length + 2);
      el.setSelectionRange(pos, pos);
    });
  };

  // File upload input refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bookInputRef = useRef<HTMLInputElement>(null);

  // Audio voice note state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);

  // Poll state
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['Taking it slow', 'I need a hug']);
  // Poll duration in days (1 to 5), defaults to 1 day
  const [pollDays, setPollDays] = useState(1);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useBodyScrollLock(isOpen);

  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  if (!isOpen) return null;

  const warningOptions = ['Grief', 'Pregnancy Loss', 'Eating Disorders'];

  const handleToggleWarning = (w: string) => {
    if (contentWarning === w) {
      setContentWarning('');
    } else {
      setContentWarning(w);
    }
  };

  const handleAddPollOption = () => {
    if (pollOptions.length < 4) {
      setPollOptions([...pollOptions, '']);
    }
  };

  const handleUpdatePollOption = (idx: number, val: string) => {
    const updated = [...pollOptions];
    updated[idx] = val;
    setPollOptions(updated);
  };

  const handleRemovePollOption = (idx: number) => {
    if (pollOptions.length > 2) {
      setPollOptions(pollOptions.filter((_, i) => i !== idx));
    }
  };

  // Image Upload Handlers
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (JPEG, PNG, WebP).');
      return;
    }

    setAttachedFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setAttachedImage(reader.result as string);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  // Book club: attach a PDF or EPUB (max 25 MB) to a post
  const handleBookSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'epub', 'mobi', 'azw3'].includes(ext || '')) {
      setError('Please choose a PDF or EPUB book.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('That book is larger than 25 MB. Please choose a smaller file.');
      return;
    }
    setAttachedBook(file);
    setError(null);
  };

  // Voice Note Handlers
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const streamRef = stream;
      const preferredMime = pickAudioMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        // Preserve the browser's true recording format — iOS Safari yields MP4/AAC,
        // and mislabelling it as webm makes the upload unplayable for everyone.
        const audioBlob = buildRecordingBlob(audioChunksRef.current, recorder);
        setRecordedBlob(audioBlob);
        const reader = new FileReader();
        reader.onloadend = () => {
          setAudioUrl(reader.result as string);
        };
        reader.readAsDataURL(audioBlob);
        streamRef.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      setError('Microphone permission was denied. Please allow microphone access to record voice notes.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    }
  };

  const deleteRecording = () => {
    setAudioUrl(null);
    setRecordedBlob(null);
    setIsPlayingAudio(false);
    setRecordingSeconds(0);
  };

  const togglePlayAudio = () => {
    if (!audioUrl) return;
    if (!audioElementRef.current) {
      audioElementRef.current = new Audio(audioUrl);
      audioElementRef.current.onended = () => setIsPlayingAudio(false);
    }

    if (isPlayingAudio) {
      audioElementRef.current.pause();
      setIsPlayingAudio(false);
    } else {
      audioElementRef.current.play();
      setIsPlayingAudio(true);
    }
  };

  const handleSelectEmoji = (emoji: string) => {
    setContent((prev) => prev + emoji);
    setShowEmojiPicker(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !pollQuestion.trim() && !audioUrl && !attachedImage && !attachedBook) return;

    setSubmitting(true);
    setError(null);

    try {
      const mediaUrls: string[] = [];

      if (attachedFile) {
        const uploadedImg = await uploadMediaAsset(attachedFile, 'posts');
        mediaUrls.push(uploadedImg);
      } else if (attachedImage) {
        mediaUrls.push(attachedImage);
      }

      if (attachedBook) {
        const uploadedBook = await uploadMediaAsset(attachedBook, 'books', attachedBook.name);
        mediaUrls.push(uploadedBook);
      }

      if (recordedBlob) {
        const uploadedAudio = await uploadMediaAsset(
          recordedBlob,
          'audio',
          `voice-note-${Date.now()}.${audioExtension(recordedBlob.type)}`,
        );
        mediaUrls.push(uploadedAudio);
      } else if (audioUrl) {
        mediaUrls.push(audioUrl);
      }

      const payload: any = {
        content:
          content.trim() ||
          (attachedBook
            ? `📚 ${attachedBook.name.replace(/\.[^.]+$/, '')}`
            : audioUrl
              ? '🎙️ Voice note'
              : pollQuestion.trim()),
        isAnonymous,
        // Hashtags now live inside the text itself (#YourHashtag) and are read
        // from the content by the API — no forced default tag here.
        mediaUrls,
      };

      if (communityId) {
        payload.communityId = communityId;
      }

      if (challenge) {
        payload.challengeDay = challenge.day;
        // Three-part days: this post counts for this part only
        if (challenge.part) payload.challengePart = challenge.part;
      } else if (communityId) {
        // A community post counts on Day 3 only when she came via "Find a community"
        Object.assign(payload, challengeFor('communityPost'));
      }

      if (contentWarning) {
        payload.contentWarning = contentWarning.toUpperCase().replace(/\s+/g, '_');
      }

      if (showPollBuilder && pollQuestion.trim()) {
        payload.poll = {
          question: pollQuestion.trim(),
          options: pollOptions.filter((o) => o.trim().length > 0),
          durationHours: pollDays * 24,
        };
      }

      const res = await apiRequest<any>('/posts', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const newPost = res?.post || res;
      toast('Post published to community', 'success');
      if (newPost && newPost.id) {
        onPostCreated(newPost);
      }
      setContent('');
      setMentionStart(null);
      setMentionQuery(null);
      setMentionResults([]);
      setContentWarning('');
      setAttachedImage(null);
      setAttachedFile(null);
      setAttachedBook(null);
      setAudioUrl(null);
      setRecordedBlob(null);
      setShowPollBuilder(false);
      setPollDays(1);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to share post. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-sm sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-[#EBE5DF] flex flex-col my-auto max-h-[92vh] overflow-y-auto animate-in slide-in-from-bottom duration-200">
        {/* Handle */}
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mb-2 sm:hidden" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#F0ECE7]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close composer"
            className="p-1 -ml-1 text-stone-400 hover:text-stone-800 hover:bg-stone-100 rounded-full transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <h2 className="text-sm font-bold text-[#2C2623]">New post</h2>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || (!content.trim() && !pollQuestion.trim() && !audioUrl && !attachedImage && !attachedBook)}
            className="px-4 py-1.5 bg-[#FE6CC5] hover:bg-[#E02885] text-white font-bold text-xs rounded-full shadow-sm transition-all disabled:opacity-50"
          >
            {submitting ? 'Posting...' : 'Post'}
          </button>
        </div>

        {error && (
          <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
            {error}
          </div>
        )}

        {/* Content Warning Chips */}
        <div className="pt-3 pb-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-stone-500 font-medium">
              Add a content warning (optional)
            </span>
            {contentWarning && (
              <span className="text-[11px] text-[#FE6CC5] font-semibold">1 active</span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {warningOptions.map((w) => {
              const active = contentWarning === w;
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => handleToggleWarning(w)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                    active
                      ? 'bg-[#FE6CC5] text-white font-bold shadow-sm'
                      : 'bg-[#FAF5F0] text-stone-700 hover:bg-[#F2ECE6] border border-[#EBE5DF]'
                  }`}
                >
                  {w} {active && '✓'}
                </button>
              );
            })}
          </div>
        </div>

        {challenge && (
          <div className="mt-2 rounded-2xl bg-[#FFF0FA] px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B103F]">Day {challenge.day} challenge{challenge.part ? ` · Part ${challenge.part} of ${challenge.partsTotal || 3}` : ''}</p>
            <p className="mt-0.5 text-sm leading-snug text-[#330821]">{challenge.title}</p>
          </div>
        )}

        {/* Text Area */}
        <div className="pt-2">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => {
              const value = e.target.value.slice(0, POST_MAX_LENGTH);
              setContent(value);
              syncMention(value, e.target.selectionStart);
            }}
            onClick={(e) => syncMention(content, (e.target as HTMLTextAreaElement).selectionStart)}
            onKeyUp={(e) => syncMention(content, (e.target as HTMLTextAreaElement).selectionStart)}
            onBlur={() => setTimeout(() => setMentionQuery(null), 150)}
            placeholder="Today was heavier than I expected. I'm letting myself rest tonight, no guilt."
            rows={4}
            className="w-full text-xs sm:text-sm text-[#2C2623] placeholder-stone-400 focus:outline-none resize-none leading-relaxed"
          />

          {/* @mention suggestions while typing */}
          {mentionQuery !== null && (
            <div className="mb-2 rounded-2xl border border-[#EBE5DF] bg-white shadow-sm overflow-hidden">
              <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-stone-400 flex items-center space-x-1">
                <AtSign className="w-3 h-3" />
                <span>{mentionQuery ? `Tag someone for @${mentionQuery}` : 'Tag a sister'}</span>
              </p>
              {mentionLoading && mentionResults.length === 0 ? (
                <p className="px-3 py-2 text-[11px] text-stone-400">Searching…</p>
              ) : mentionResults.length === 0 ? (
                <p className="px-3 py-2 text-[11px] text-stone-500">
                  No sister found with that username.
                </p>
              ) : (
                mentionResults.map((sis) => (
                  <button
                    key={sis.userId}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      insertMention(sis);
                    }}
                    className="w-full flex items-center space-x-2.5 px-3 py-2 text-left hover:bg-[#FAF7F5] transition-colors"
                  >
                    <span className="w-7 h-7 rounded-full bg-[#FFF0F7] overflow-hidden flex items-center justify-center text-[10px] font-bold text-[#FE6CC5] border border-[#EBE5DF] shrink-0">
                      {sis.avatarUrl ? (
                        <img src={sis.avatarUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        (sis.displayName || '?').charAt(0).toUpperCase()
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-bold text-[#2C2623] truncate">
                        {sis.displayName}
                      </span>
                      <span className="block text-[10px] text-stone-400 truncate">
                        @{sis.username}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] text-stone-400 pb-2">
            <span className="flex items-center space-x-1">
              <AtSign className="w-3 h-3" />
              <span>Type @username to tag a sister</span>
            </span>
            <span>{content.length.toLocaleString()} / {POST_MAX_LENGTH.toLocaleString()}</span>
          </div>
        </div>

        {/* Attached image preview */}
        {attachedImage && (
          <div className="my-2 p-2 bg-[#FAF7F5] rounded-2xl border border-[#EBE5DF] flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <img
                src={attachedImage}
                alt="Attachment preview"
                className="w-12 h-12 rounded-xl object-cover border border-stone-200"
              />
              <div className="text-left">
                <p className="text-xs font-semibold text-[#2C2623]">Photo attached</p>
                <p className="text-[10px] text-stone-400">Ready to post</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setAttachedImage(null);
                setAttachedFile(null);
              }}
              className="p-1 text-stone-400 hover:text-rose-600 rounded-full"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Attached book (book club) */}
        {attachedBook && (
          <div className="my-2 p-2 bg-[#FAF7F5] rounded-2xl border border-[#EBE5DF] flex items-center justify-between">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#5B103F] text-white flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="text-left min-w-0">
                <p className="text-xs font-semibold text-[#2C2623] truncate">{attachedBook.name}</p>
                <p className="text-[10px] text-stone-400">
                  Book attached · {(attachedBook.size / (1024 * 1024)).toFixed(1)} MB
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachedBook(null)}
              className="p-1 text-stone-400 hover:text-rose-600 rounded-full shrink-0"
              aria-label="Remove book"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active voice note recording / preview */}
        {isRecording && (
          <div className="my-2 p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between animate-pulse">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
              <span className="text-xs font-bold text-rose-700">
                Recording voice note... {recordingSeconds}s
              </span>
            </div>
            <button
              type="button"
              onClick={stopRecording}
              className="px-3 py-1 bg-rose-600 text-white rounded-full text-xs font-bold flex items-center space-x-1 shadow-sm"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Done</span>
            </button>
          </div>
        )}

        {audioUrl && !isRecording && (
          <div className="my-2 p-3 bg-[#FFF0F7] border border-[#FDE1EF] rounded-2xl flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={togglePlayAudio}
                className="w-8 h-8 rounded-full bg-[#FE6CC5] text-white flex items-center justify-center shadow-sm"
              >
                {isPlayingAudio ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <div>
                <p className="text-xs font-bold text-[#5B103F]">Voice note ready</p>
                <p className="text-[10px] text-stone-500">Tap play to review</p>
              </div>
            </div>
            <button
              type="button"
              onClick={deleteRecording}
              className="p-1.5 text-stone-400 hover:text-rose-600 rounded-full"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Comprehensive Emoji Picker Popover */}
        {showEmojiPicker && (
          <div className="my-2">
            <EmojiPicker
              onSelectEmoji={handleSelectEmoji}
              onClose={() => setShowEmojiPicker(false)}
            />
          </div>
        )}

        {/* Hidden File Input for Image Upload */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageSelect}
          className="hidden"
        />

        {/* Hidden File Input for Book Upload (book club) */}
        <input
          ref={bookInputRef}
          type="file"
          accept=".pdf,.epub,.mobi,.azw3,application/pdf,application/epub+zip"
          onChange={handleBookSelect}
          className="hidden"
        />

        {/* Toolbar Icons */}
        <div className="flex items-center space-x-4 py-2 border-y border-[#F0ECE7] text-stone-500">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-1 hover:text-[#FE6CC5] transition-colors"
            title="Upload photo"
          >
            <ImageIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowPollBuilder(!showPollBuilder)}
            className={`p-1 transition-colors ${showPollBuilder ? 'text-[#FE6CC5]' : 'hover:text-[#FE6CC5]'}`}
            title="Add poll"
          >
            <BarChart2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => bookInputRef.current?.click()}
            className={`p-1 transition-colors ${attachedBook ? 'text-[#FE6CC5]' : 'hover:text-[#FE6CC5]'}`}
            title="Attach a book (PDF or EPUB)"
          >
            <BookOpen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            className={`p-1 transition-colors ${showEmojiPicker ? 'text-[#FE6CC5]' : 'hover:text-[#FE6CC5]'}`}
            title="Add emoji"
          >
            <Smile className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            className={`p-1 transition-colors ${isRecording ? 'text-rose-600 animate-pulse' : 'hover:text-[#FE6CC5]'}`}
            title={isRecording ? 'Stop recording' : 'Record voice note'}
          >
            <Mic className="w-4 h-4" />
          </button>
        </div>

        {/* Post Anonymously Card */}
        <div className="my-3 p-3 bg-[#FAF7F5] rounded-2xl border border-[#EBE5DF] flex items-center justify-between">
          <div className="pr-3">
            <p className="text-xs font-bold text-[#2C2623]">Post anonymously</p>
            <p className="text-[11px] text-stone-500">
              Your name, photo and username stay hidden
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAnonymous(!isAnonymous)}
            className={`w-11 h-6 rounded-full transition-colors relative focus:outline-none p-0.5 ${
              isAnonymous ? 'bg-[#5B103F]' : 'bg-stone-300'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                isAnonymous ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Poll Builder Drawer */}
        {showPollBuilder && (
          <div className="p-3 bg-[#FAF7F5] rounded-2xl border border-[#EBE5DF] space-y-3 mb-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#2C2623]">Create a poll</span>
              <button
                type="button"
                onClick={() => setShowPollBuilder(false)}
                className="text-xs text-stone-400 hover:text-stone-600"
              >
                Remove
              </button>
            </div>
            <input
              type="text"
              placeholder="Ask a community question..."
              value={pollQuestion}
              onChange={(e) => setPollQuestion(e.target.value)}
              className="w-full text-xs p-2 rounded-xl border border-[#EBE5DF] bg-white focus:outline-none focus:border-[#FE6CC5]"
            />
            <div className="space-y-1.5">
              {pollOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center space-x-1.5">
                  <input
                    type="text"
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChange={(e) => handleUpdatePollOption(idx, e.target.value)}
                    className="flex-1 text-xs p-2 rounded-xl border border-[#EBE5DF] bg-white focus:outline-none focus:border-[#FE6CC5]"
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePollOption(idx)}
                      className="p-1.5 text-stone-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {pollOptions.length < 4 && (
              <button
                type="button"
                onClick={handleAddPollOption}
                className="w-full py-1.5 text-xs text-[#FE6CC5] font-bold rounded-xl border border-dashed border-[#FE6CC5]/40 hover:bg-[#FFF0F7] flex items-center justify-center space-x-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add option</span>
              </button>
            )}

            {/* Poll duration: 1 to 5 days */}
            <label className="block pt-2 border-t border-[#EBE5DF]">
              <span className="block text-[11px] font-bold text-[#2C2623] mb-1">Poll duration</span>
              <select
                value={pollDays}
                onChange={(e) => setPollDays(Number(e.target.value))}
                className="w-full text-xs p-2 rounded-xl border border-[#EBE5DF] bg-white focus:outline-none focus:border-[#FE6CC5]"
              >
                {[1, 2, 3, 4, 5].map((d) => (
                  <option key={d} value={d}>
                    {d} {d === 1 ? 'day' : 'days'}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
