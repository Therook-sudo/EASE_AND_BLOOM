'use client';

import React, { useState } from 'react';
import {
  X,
  Image as ImageIcon,
  BarChart2,
  Smile,
  Mic,
  Trash2,
  Plus,
  Check
} from 'lucide-react';
import { useAuthStore } from '../../lib/auth-store';
import { apiRequest } from '../../lib/api';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onPostCreated: (newPost: any) => void;
}

export default function CreatePostModal({ isOpen, onClose, onPostCreated }: Props) {
  const { user } = useAuthStore();

  const [content, setContent] = useState('');
  const [contentWarning, setContentWarning] = useState<string>('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [showPollBuilder, setShowPollBuilder] = useState(false);

  // Poll state
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['Taking it slow', 'I need a hug']);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !pollQuestion.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      const payload: any = {
        content: content.trim() || pollQuestion.trim(),
        isAnonymous,
        contentWarning: contentWarning ? contentWarning.toUpperCase().replace(/\s+/g, '_') : null,
        mediaUrls: attachedImage ? [attachedImage] : [],
        tagNames: ['Wellness'],
      };

      if (showPollBuilder && pollQuestion.trim()) {
        payload.poll = {
          question: pollQuestion.trim(),
          options: pollOptions.filter((o) => o.trim().length > 0),
          durationHours: 24,
        };
      }

      const res = await apiRequest<{ post: any }>('/posts', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      onPostCreated(res.post);
      setContent('');
      setContentWarning('');
      setAttachedImage(null);
      setShowPollBuilder(false);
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
            className="text-xs font-semibold text-stone-500 hover:text-stone-800 transition-colors"
          >
            Cancel
          </button>
          <h2 className="text-sm font-bold text-[#2C2623]">New post</h2>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || (!content.trim() && !pollQuestion.trim())}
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

        {/* Text Area */}
        <div className="pt-2">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value.slice(0, 500))}
            placeholder="Today was heavier than I expected. I'm letting myself rest tonight, no guilt."
            rows={4}
            className="w-full text-xs sm:text-sm text-[#2C2623] placeholder-stone-400 focus:outline-none resize-none leading-relaxed"
          />
          <div className="flex items-center justify-between text-[11px] text-stone-400 pb-2">
            <span className="flex items-center space-x-1 text-emerald-600 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span>Draft saved</span>
            </span>
            <span>{content.length} / 500</span>
          </div>
        </div>

        {/* Attached image preview */}
        {attachedImage && (
          <div className="my-2 p-2 bg-[#FAF7F5] rounded-2xl border border-[#EBE5DF] flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <img
                src={attachedImage}
                alt="Attachment preview"
                className="w-10 h-10 rounded-xl object-cover border border-stone-200"
              />
              <div className="text-left">
                <p className="text-xs font-semibold text-[#2C2623] truncate max-w-[180px]">
                  attached_photo.jpg
                </p>
                <p className="text-[10px] text-stone-400">Attached</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              className="p-1 text-stone-400 hover:text-rose-600 rounded-full"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Toolbar Icons */}
        <div className="flex items-center space-x-4 py-2 border-y border-[#F0ECE7] text-stone-500">
          <button
            type="button"
            onClick={() => {
              const url = prompt('Paste an image URL for your post:');
              if (url) setAttachedImage(url);
            }}
            className="p-1 hover:text-[#FE6CC5] transition-colors"
            title="Add photo"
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
            onClick={() => setContent((c) => c + ' 🌸')}
            className="p-1 hover:text-[#FE6CC5] transition-colors"
            title="Add emoji"
          >
            <Smile className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => alert('Audio recording will be supported in upcoming release.')}
            className="p-1 hover:text-[#FE6CC5] transition-colors"
            title="Voice note"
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
            className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-200 ease-in-out shrink-0 ${
              isAnonymous ? 'bg-[#6D2AA1]' : 'bg-stone-300'
            }`}
          >
            <div
              className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                isAnonymous ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Poll Builder (Collapsible) */}
        {showPollBuilder && (
          <div className="p-3.5 bg-[#FFF9F6] rounded-2xl border border-[#F5E6DC] space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#2C2623]">
              <span className="flex items-center space-x-1.5">
                <BarChart2 className="w-4 h-4 text-[#FE6CC5]" />
                <span>Poll</span>
              </span>
              <button
                type="button"
                onClick={() => setShowPollBuilder(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Your question
              </label>
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="How are we all feeling today, sisters?"
                className="w-full px-3 py-2 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5]"
              />
            </div>

            <div className="space-y-1.5">
              {pollOptions.map((opt, i) => (
                <div key={i} className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => handleUpdatePollOption(i, e.target.value)}
                    placeholder={`Option ${i + 1}`}
                    className="flex-1 px-3 py-1.5 bg-white border border-[#EBE5DF] rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5]"
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePollOption(i)}
                      className="text-stone-400 hover:text-rose-500"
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
                className="text-xs font-semibold text-[#FE6CC5] hover:text-[#E02885] flex items-center space-x-1 pt-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add option</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
