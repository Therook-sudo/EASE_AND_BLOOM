'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Image as ImageIcon, Trash2 } from 'lucide-react';
import { Post } from '../../lib/types';
import { apiRequest } from '../../lib/api';
import { uploadMediaAsset } from '../../lib/upload';
import { toast } from '../ui/Toast';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';
import { isAudioMediaUrl } from '../../lib/audio';

interface Props {
  post: Post | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: (post: Post) => void;
}

const WARNINGS = ['Grief', 'Pregnancy Loss', 'Eating Disorders'];

/** Author-only edit sheet for a post's words, content warning and photo. */
export default function EditPostModal({ post, isOpen, onClose, onUpdated }: Props) {
  const [content, setContent] = useState('');
  const [contentWarning, setContentWarning] = useState('');
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen || !post) return;
    setContent(post.content || '');
    setContentWarning(
      post.contentWarning
        ? post.contentWarning
            .replace(/_/g, ' ')
            .toLowerCase()
            .replace(/\b\w/g, (c) => c.toUpperCase())
        : '',
    );
    setMediaUrls(post.mediaUrls || []);
    setAttachedFile(null);
    setPreview(null);
    setError(null);
    setSaving(false);
  }, [isOpen, post?.id]);

  const firstMedia = mediaUrls[0];
  const editablePhoto = firstMedia && !isAudioMediaUrl(firstMedia) && !/\.(pdf|epub|mobi|azw3)(\?|#|$)/i.test(firstMedia)
    ? firstMedia
    : null;

  const handlePickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose a photo (JPEG, PNG or WebP).');
      return;
    }
    setAttachedFile(file);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || saving) return;
    if (!content.trim()) {
      setError('Your post needs some words.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      let nextMedia = mediaUrls;
      if (attachedFile) {
        const uploaded = await uploadMediaAsset(attachedFile, 'posts');
        nextMedia = [uploaded, ...mediaUrls.filter((u) => u !== editablePhoto)];
      }

      const updated = await apiRequest<Post>(`/posts/${post.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          content: content.trim(),
          contentWarning: contentWarning
            ? contentWarning.toUpperCase().replace(/\s+/g, '_')
            : '',
          mediaUrls: nextMedia,
        }),
      });

      toast('Post updated', 'success');
      onUpdated(updated);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not save your changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !post) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm overscroll-contain">
      <form
        onSubmit={handleSave}
        className="w-full max-w-sm sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-[#EBE5DF] flex flex-col my-auto max-h-[92vh] overflow-y-auto overscroll-contain animate-in slide-in-from-bottom duration-200"
      >
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mb-2 sm:hidden" />

        <div className="flex items-center justify-between pb-3 border-b border-[#F0ECE7]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 -ml-1 text-stone-400 hover:text-stone-800 hover:bg-stone-100 rounded-full transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <h2 className="text-sm font-bold text-[#2C2623]">Edit post</h2>
          <button
            type="submit"
            disabled={saving || !content.trim()}
            className="px-4 py-1.5 bg-[#FE6CC5] hover:bg-[#E02885] text-white font-bold text-xs rounded-full shadow-sm transition-all disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>

        {error && (
          <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
            {error}
          </div>
        )}

        <div className="pt-3 pb-2 space-y-1.5">
          <span className="text-[11px] text-stone-500 font-medium">
            Content warning (optional)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {WARNINGS.map((w) => {
              const active = contentWarning.toLowerCase() === w.toLowerCase();
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => setContentWarning(active ? '' : w)}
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

        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value.slice(0, 2000))}
          rows={5}
          className="w-full text-xs sm:text-sm text-[#2C2623] placeholder-stone-400 focus:outline-none resize-none leading-relaxed"
          placeholder="What would you like to say?"
        />
        <div className="flex items-center justify-end text-[11px] text-stone-400 pb-2">
          {content.length} / 2000
        </div>

        {(preview || editablePhoto) && (
          <div className="my-2 p-2 bg-[#FAF7F5] rounded-2xl border border-[#EBE5DF] flex items-center justify-between">
            <div className="flex items-center space-x-2.5 min-w-0">
              <img
                src={preview || editablePhoto || ''}
                alt="Post photo"
                className="w-14 h-14 rounded-xl object-cover border border-stone-200"
              />
              <div className="text-left min-w-0">
                <p className="text-xs font-semibold text-[#2C2623]">
                  {preview ? 'New photo ready' : 'Photo attached'}
                </p>
                <p className="text-[10px] text-stone-400">Tap the bin to remove</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMediaUrls((prev) => prev.filter((u) => u !== editablePhoto));
                setAttachedFile(null);
                setPreview(null);
              }}
              className="p-1.5 text-stone-400 hover:text-rose-600 rounded-full"
              aria-label="Remove photo"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePickImage}
          className="hidden"
        />

        <div className="flex items-center justify-between pt-2 border-t border-[#F0ECE7]">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center space-x-1.5 text-xs font-semibold text-stone-600 hover:text-[#FE6CC5] transition-colors"
          >
            <ImageIcon className="w-4 h-4" />
            <span>{preview || editablePhoto ? 'Replace photo' : 'Add a photo'}</span>
          </button>
          <span className="text-[10px] text-stone-400">Only you can edit this post</span>
        </div>
      </form>
    </div>
  );
}
