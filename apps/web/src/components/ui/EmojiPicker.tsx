'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, X, Sparkles, Smile, Heart, Flower2, Coffee, Hand, Lightbulb } from 'lucide-react';

interface EmojiItem {
  emoji: string;
  name: string;
  keywords: string[];
}

interface EmojiCategory {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  emojis: EmojiItem[];
}

const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'wellness',
    label: 'Wellness & Love',
    icon: Sparkles,
    emojis: [
      { emoji: '🌸', name: 'cherry blossom', keywords: ['flower', 'blossom', 'spring', 'pink', 'gentle'] },
      { emoji: '💕', name: 'two hearts', keywords: ['love', 'pink', 'care', 'sisterhood'] },
      { emoji: '✨', name: 'sparkles', keywords: ['magic', 'shine', 'glow', 'light', 'clean'] },
      { emoji: '🫂', name: 'people hugging', keywords: ['hug', 'support', 'comfort', 'love', 'care'] },
      { emoji: '💖', name: 'sparkling heart', keywords: ['love', 'pink', 'warmth', 'joy'] },
      { emoji: '🌿', name: 'herb', keywords: ['leaf', 'nature', 'healing', 'plant', 'grow'] },
      { emoji: '☕', name: 'coffee', keywords: ['tea', 'mug', 'warm', 'morning', 'comfort'] },
      { emoji: '🍵', name: 'teacup without handle', keywords: ['green tea', 'matcha', 'calm', 'soothing'] },
      { emoji: '🫖', name: 'teapot', keywords: ['tea', 'brew', 'warmth', 'cozy'] },
      { emoji: '🤍', name: 'white heart', keywords: ['pure', 'peace', 'love', 'clarity'] },
      { emoji: '🥰', name: 'smiling face with hearts', keywords: ['love', 'adore', 'happy', 'warm'] },
      { emoji: '💐', name: 'bouquet', keywords: ['flowers', 'bloom', 'gift', 'appreciation'] },
      { emoji: '🫶', name: 'heart hands', keywords: ['love', 'support', 'sisterhood', 'thanks'] },
      { emoji: '🧘‍♀️', name: 'woman in lotus position', keywords: ['meditation', 'yoga', 'calm', 'breath', 'peace'] },
      { emoji: '🕊️', name: 'dove', keywords: ['peace', 'gentle', 'freedom', 'hope'] },
      { emoji: '🕯️', name: 'candle', keywords: ['light', 'relax', 'scent', 'evening', 'warmth'] },
      { emoji: '🛁', name: 'bathtub', keywords: ['bath', 'soak', 'self-care', 'relax', 'clean'] },
      { emoji: '💆‍♀️', name: 'woman getting massage', keywords: ['relax', 'pamper', 'spa', 'relief'] },
      { emoji: '🌷', name: 'tulip', keywords: ['flower', 'spring', 'soft', 'bloom'] },
      { emoji: '🌻', name: 'sunflower', keywords: ['bright', 'happy', 'sun', 'yellow'] },
      { emoji: '🌙', name: 'crescent moon', keywords: ['night', 'sleep', 'rest', 'dream'] },
      { emoji: '☀️', name: 'sun', keywords: ['morning', 'warm', 'shine', 'energy'] },
      { emoji: '🌈', name: 'rainbow', keywords: ['hope', 'promise', 'joy', 'color'] },
      { emoji: '🌺', name: 'hibiscus', keywords: ['flower', 'tropical', 'bloom'] },
    ],
  },
  {
    id: 'smileys',
    label: 'Smileys & Feelings',
    icon: Smile,
    emojis: [
      { emoji: '😊', name: 'smiling face with smiling eyes', keywords: ['happy', 'warm', 'gentle'] },
      { emoji: '🥹', name: 'face holding back tears', keywords: ['touched', 'gratitude', 'emotional', 'proud'] },
      { emoji: '🥺', name: 'pleading face', keywords: ['soft', 'sweet', 'puppy eyes', 'begging'] },
      { emoji: '😌', name: 'relieved face', keywords: ['peaceful', 'content', 'calm', 'rest'] },
      { emoji: '😴', name: 'sleeping face', keywords: ['tired', 'sleep', 'rest', 'night', 'exhausted'] },
      { emoji: '😭', name: 'loudly crying face', keywords: ['sad', 'tears', 'overwhelmed', 'crying'] },
      { emoji: '😢', name: 'crying face', keywords: ['sad', 'tear', 'hurt', 'tender'] },
      { emoji: '🥲', name: 'smiling face with tear', keywords: ['resilient', 'proud', 'bittersweet'] },
      { emoji: '😃', name: 'grinning face with big eyes', keywords: ['happy', 'excited', 'joy'] },
      { emoji: '😄', name: 'grinning face with smiling eyes', keywords: ['smile', 'joy', 'laugh'] },
      { emoji: '😁', name: 'beaming face with smiling eyes', keywords: ['cheese', 'excited'] },
      { emoji: '😆', name: 'grinning squinting face', keywords: ['laughing', 'haha', 'giggle'] },
      { emoji: '😂', name: 'face with tears of joy', keywords: ['laugh', 'lol', 'funny', 'crying'] },
      { emoji: '🤣', name: 'rolling on the floor laughing', keywords: ['lmao', 'rofl', 'hilarious'] },
      { emoji: '🙂', name: 'slightly smiling face', keywords: ['fine', 'okay', 'gentle'] },
      { emoji: '🙃', name: 'upside-down face', keywords: ['silly', 'irony', 'over it'] },
      { emoji: '😉', name: 'winking face', keywords: ['wink', 'flirt', 'playful'] },
      { emoji: '😍', name: 'smiling face with heart-eyes', keywords: ['love', 'crush', 'gorgeous'] },
      { emoji: '😘', name: 'face blowing a kiss', keywords: ['kiss', 'love', 'sweet'] },
      { emoji: '😚', name: 'kissing face with closed eyes', keywords: ['kiss', 'sweet'] },
      { emoji: '😋', name: 'face savoring food', keywords: ['yummy', 'delicious', 'treat'] },
      { emoji: '😛', name: 'face with tongue', keywords: ['silly', 'tongue', 'fun'] },
      { emoji: '😜', name: 'winking face with tongue', keywords: ['crazy', 'playful', 'joke'] },
      { emoji: '🤪', name: 'zany face', keywords: ['goofy', 'wild', 'fun'] },
      { emoji: '🤗', name: 'smiling face with open hands', keywords: ['hug', 'welcome', 'warmth'] },
      { emoji: '🤭', name: 'face with hand over mouth', keywords: ['giggle', 'oops', 'secret'] },
      { emoji: '🤫', name: 'shushing face', keywords: ['quiet', 'whisper', 'peaceful'] },
      { emoji: '🤔', name: 'thinking face', keywords: ['wondering', 'hmm', 'curious'] },
      { emoji: '🫡', name: 'saluting face', keywords: ['respect', 'yes', 'got it'] },
      { emoji: '🥳', name: 'partying face', keywords: ['celebrate', 'cheers', 'birthday', 'yay'] },
      { emoji: '😎', name: 'smiling face with sunglasses', keywords: ['cool', 'chill', 'confident'] },
      { emoji: '🤓', name: 'nerd face', keywords: ['smart', 'reading', 'learning'] },
      { emoji: '🧐', name: 'face with monocle', keywords: ['inspecting', 'reading', 'noticing'] },
      { emoji: '😐', name: 'neutral face', keywords: ['meh', 'straight face', 'blank'] },
      { emoji: '😑', name: 'expressionless face', keywords: ['done', 'unimpressed', 'tired'] },
      { emoji: '😶', name: 'face without mouth', keywords: ['speechless', 'silent'] },
      { emoji: '🙄', name: 'face with rolling eyes', keywords: ['annoyed', 'whatever', 'eyes'] },
      { emoji: '😮‍💨', name: 'face exhaling', keywords: ['sigh', 'relief', 'tired', 'exhale'] },
      { emoji: '🥱', name: 'yawning face', keywords: ['yawn', 'sleepy', 'bedtime'] },
      { emoji: '🤤', name: 'drooling face', keywords: ['sleep', 'craving', 'yummy'] },
      { emoji: '😪', name: 'sleepy face', keywords: ['tired', 'rest', 'snooze'] },
      { emoji: '😵‍💫', name: 'face with spiral eyes', keywords: ['dizzy', 'overwhelmed', 'foggy'] },
      { emoji: '🤯', name: 'exploding head', keywords: ['mind blown', 'shocked'] },
      { emoji: '😳', name: 'flushed face', keywords: ['shy', 'blushing', 'surprised'] },
      { emoji: '🥺', name: 'pleading face', keywords: ['please', 'soft', 'baby'] },
      { emoji: '😥', name: 'sad but relieved face', keywords: ['whew', 'close call'] },
      { emoji: '😓', name: 'downcast face with sweat', keywords: ['stressed', 'hard work', 'tired'] },
      { emoji: '😩', name: 'weary face', keywords: ['exhausted', 'over it', 'long day'] },
      { emoji: '😫', name: 'tired face', keywords: ['done', 'sleepy', 'fed up'] },
    ],
  },
  {
    id: 'gestures',
    label: 'Hands & Gestures',
    icon: Hand,
    emojis: [
      { emoji: '🫶', name: 'heart hands', keywords: ['love', 'thanks', 'sisterhood', 'support'] },
      { emoji: '🫂', name: 'people hugging', keywords: ['hug', 'embrace', 'comfort', 'care'] },
      { emoji: '🙏', name: 'folded hands', keywords: ['prayer', 'thank you', 'gratitude', 'blessing'] },
      { emoji: '👏', name: 'clapping hands', keywords: ['applause', 'proud', 'yay', 'congrats'] },
      { emoji: '🙌', name: 'raising hands', keywords: ['celebrate', 'praise', 'hooray'] },
      { emoji: '👋', name: 'waving hand', keywords: ['hello', 'hi', 'bye', 'welcome'] },
      { emoji: '🤝', name: 'handshake', keywords: ['agreement', 'deal', 'partnership'] },
      { emoji: '👍', name: 'thumbs up', keywords: ['yes', 'agree', 'good', 'ok'] },
      { emoji: '✌️', name: 'victory hand', keywords: ['peace', 'v', 'two'] },
      { emoji: '🤞', name: 'crossed fingers', keywords: ['luck', 'hope', 'wish'] },
      { emoji: '🫰', name: 'hand with index finger and thumb crossed', keywords: ['korean heart', 'love', 'money'] },
      { emoji: '🤟', name: 'love-you gesture', keywords: ['i love you', 'rock on'] },
      { emoji: '💅', name: 'nail polish', keywords: ['pamper', 'beauty', 'confidence', 'slay'] },
      { emoji: '💪', name: 'flexed biceps', keywords: ['strong', 'strength', 'healthy', 'warrior'] },
      { emoji: '✍️', name: 'writing hand', keywords: ['journal', 'note', 'writing', 'reflection'] },
      { emoji: '🤳', name: 'selfie', keywords: ['photo', 'camera', 'me'] },
      { emoji: '👌', name: 'ok hand', keywords: ['perfect', 'okay', 'fine'] },
      { emoji: '🤌', name: 'pinched fingers', keywords: ['chef kiss', 'perfection', 'italian'] },
      { emoji: '🤏', name: 'pinching hand', keywords: ['little bit', 'tiny', 'almost'] },
      { emoji: '✋', name: 'raised hand', keywords: ['stop', 'high five', 'present'] },
    ],
  },
  {
    id: 'hearts',
    label: 'Hearts & Warmth',
    icon: Heart,
    emojis: [
      { emoji: '💖', name: 'sparkling heart', keywords: ['love', 'pink', 'magical', 'sweet'] },
      { emoji: '💕', name: 'two hearts', keywords: ['love', 'gentle', 'affection'] },
      { emoji: '💗', name: 'growing heart', keywords: ['love', 'excited', 'warmth'] },
      { emoji: '💓', name: 'beating heart', keywords: ['pulse', 'love', 'alive'] },
      { emoji: '💞', name: 'revolving hearts', keywords: ['revolving', 'love', 'sisters'] },
      { emoji: '💘', name: 'heart with arrow', keywords: ['cupid', 'love', 'struck'] },
      { emoji: '💝', name: 'heart with ribbon', keywords: ['gift', 'love', 'present'] },
      { emoji: '❤️', name: 'red heart', keywords: ['classic', 'love', 'passion'] },
      { emoji: '🩷', name: 'pink heart', keywords: ['soft', 'kind', 'friendship', 'bloom'] },
      { emoji: '🧡', name: 'orange heart', keywords: ['warm', 'friendship', 'sunset'] },
      { emoji: '💛', name: 'yellow heart', keywords: ['sunshine', 'friendship', 'bright'] },
      { emoji: '💚', name: 'green heart', keywords: ['healing', 'nature', 'health'] },
      { emoji: '🩵', name: 'light blue heart', keywords: ['peace', 'sky', 'calm'] },
      { emoji: '💙', name: 'blue heart', keywords: ['trust', 'depth', 'loyalty'] },
      { emoji: '💜', name: 'purple heart', keywords: ['deep', 'sanctuary', 'community'] },
      { emoji: '🤎', name: 'brown heart', keywords: ['earth', 'grounded', 'comfort'] },
      { emoji: '🖤', name: 'black heart', keywords: ['mystery', 'chic', 'strength'] },
      { emoji: '🩶', name: 'grey heart', keywords: ['calm', 'neutral', 'soft'] },
      { emoji: '🤍', name: 'white heart', keywords: ['pure', 'peaceful', 'tender'] },
      { emoji: '💔', name: 'broken heart', keywords: ['grief', 'heartbreak', 'sorrow', 'healing'] },
      { emoji: '❤️‍🩹', name: 'mending heart', keywords: ['healing', 'recovering', 'getting better'] },
      { emoji: '❤️‍🔥', name: 'heart on fire', keywords: ['passion', 'strength', 'energy'] },
      { emoji: '💌', name: 'love letter', keywords: ['letter', 'message', 'note', 'dear'] },
    ],
  },
  {
    id: 'nature',
    label: 'Nature & Flowers',
    icon: Flower2,
    emojis: [
      { emoji: '🌸', name: 'cherry blossom', keywords: ['flower', 'blossom', 'pink'] },
      { emoji: '🌺', name: 'hibiscus', keywords: ['flower', 'tropical'] },
      { emoji: '🌷', name: 'tulip', keywords: ['flower', 'pink', 'bloom'] },
      { emoji: '🌻', name: 'sunflower', keywords: ['sun', 'bright', 'yellow'] },
      { emoji: '🌹', name: 'rose', keywords: ['red', 'flower', 'romance'] },
      { emoji: '🪻', name: 'hyacinth', keywords: ['purple', 'flower', 'lavender'] },
      { emoji: '🌼', name: 'blossom', keywords: ['white', 'yellow', 'flower'] },
      { emoji: '🌱', name: 'seedling', keywords: ['growth', 'beginning', 'green', 'sprout'] },
      { emoji: '🌿', name: 'herb', keywords: ['leaves', 'nature', 'tea', 'calm'] },
      { emoji: '🪴', name: 'potted plant', keywords: ['houseplant', 'home', 'green'] },
      { emoji: '🍃', name: 'fluttering leaf', keywords: ['wind', 'breeze', 'fresh'] },
      { emoji: '🍁', name: 'maple leaf', keywords: ['autumn', 'fall', 'orange'] },
      { emoji: '🍂', name: 'fallen leaf', keywords: ['leaves', 'cozy', 'season'] },
      { emoji: '🌾', name: 'sheaf of rice', keywords: ['harvest', 'nature', 'grain'] },
      { emoji: '🍄', name: 'mushroom', keywords: ['forest', 'fairy', 'earth'] },
      { emoji: '🦋', name: 'butterfly', keywords: ['transformation', 'rebirth', 'gentle', 'wings'] },
      { emoji: '🐝', name: 'honeybee', keywords: ['bee', 'sweet', 'honey', 'pollinate'] },
      { emoji: '🕊️', name: 'dove', keywords: ['peace', 'bird', 'hope'] },
      { emoji: '🐈', name: 'cat', keywords: ['kitten', 'pet', 'cuddle'] },
      { emoji: '🐕', name: 'dog', keywords: ['puppy', 'loyal', 'pet'] },
    ],
  },
  {
    id: 'food',
    label: 'Warmth & Comfort',
    icon: Coffee,
    emojis: [
      { emoji: '☕', name: 'hot beverage', keywords: ['coffee', 'tea', 'warm'] },
      { emoji: '🍵', name: 'teacup', keywords: ['green tea', 'herbal tea', 'infusion'] },
      { emoji: '🫖', name: 'teapot', keywords: ['steep', 'herbal', 'brew'] },
      { emoji: '🍯', name: 'honey pot', keywords: ['honey', 'sweet', 'soothing'] },
      { emoji: '🥣', name: 'bowl with spoon', keywords: ['soup', 'porridge', 'comfort food'] },
      { emoji: '🥗', name: 'green salad', keywords: ['healthy', 'fresh', 'nourish'] },
      { emoji: '🥑', name: 'avocado', keywords: ['healthy', 'green', 'breakfast'] },
      { emoji: '🍓', name: 'strawberry', keywords: ['berry', 'sweet', 'fruit'] },
      { emoji: '🫐', name: 'blueberries', keywords: ['berries', 'antioxidants', 'fresh'] },
      { emoji: '🍋', name: 'lemon', keywords: ['citrus', 'cleanse', 'water'] },
      { emoji: '🍊', name: 'tangerine', keywords: ['citrus', 'vitamin c'] },
      { emoji: '🍎', name: 'red apple', keywords: ['crisp', 'fruit'] },
      { emoji: '🥞', name: 'pancakes', keywords: ['weekend', 'comfort', 'breakfast'] },
      { emoji: '🥐', name: 'croissant', keywords: ['bakery', 'morning', 'treat'] },
      { emoji: '🥖', name: 'baguette', keywords: ['bread', 'warm'] },
      { emoji: '🍫', name: 'chocolate bar', keywords: ['cocoa', 'treat', 'cravings', 'comfort'] },
      { emoji: '🍪', name: 'cookie', keywords: ['bake', 'biscuit', 'sweet'] },
      { emoji: '🍰', name: 'shortcake', keywords: ['cake', 'slice', 'celebration'] },
      { emoji: '🧁', name: 'cupcake', keywords: ['sweet', 'treat', 'frosting'] },
      { emoji: '🧃', name: 'beverage box', keywords: ['juice', 'sip'] },
    ],
  },
  {
    id: 'objects',
    label: 'Home & Daily Life',
    icon: Lightbulb,
    emojis: [
      { emoji: '📖', name: 'open book', keywords: ['reading', 'learning', 'story', 'quiet'] },
      { emoji: '📚', name: 'books', keywords: ['study', 'library', 'read'] },
      { emoji: '🛋️', name: 'couch and lamp', keywords: ['rest', 'living room', 'cozy', 'home'] },
      { emoji: '🛏️', name: 'bed', keywords: ['sleep', 'rest', 'nap', 'bedtime'] },
      { emoji: '🛁', name: 'bathtub', keywords: ['bath', 'soak', 'self care', 'bubbles'] },
      { emoji: '🧴', name: 'lotion bottle', keywords: ['skincare', 'moisturizer', 'care'] },
      { emoji: '🧼', name: 'soap', keywords: ['clean', 'wash', 'fresh'] },
      { emoji: '🕯️', name: 'candle', keywords: ['aroma', 'peace', 'warmth', 'light'] },
      { emoji: '🧸', name: 'teddy bear', keywords: ['cozy', 'soft', 'comfort', 'baby'] },
      { emoji: '🎀', name: 'ribbon', keywords: ['bow', 'pink', 'cute', 'gift'] },
      { emoji: '🎁', name: 'wrapped gift', keywords: ['present', 'surprise', 'celebrate'] },
      { emoji: '🎈', name: 'balloon', keywords: ['party', 'joy', 'celebration'] },
      { emoji: '🎵', name: 'musical note', keywords: ['music', 'song', 'relaxing sounds'] },
      { emoji: '🎧', name: 'headphones', keywords: ['podcast', 'music', 'listen'] },
      { emoji: '📱', name: 'mobile phone', keywords: ['text', 'call', 'app'] },
      { emoji: '💻', name: 'laptop', keywords: ['work', 'screen', 'write'] },
      { emoji: '🧶', name: 'yarn', keywords: ['knit', 'crochet', 'craft'] },
      { emoji: '🧵', name: 'thread', keywords: ['sewing', 'mend'] },
      { emoji: '🔑', name: 'key', keywords: ['lock', 'secret', 'open'] },
      { emoji: '💎', name: 'gem stone', keywords: ['sparkle', 'precious', 'value'] },
    ],
  },
];

interface EmojiPickerProps {
  onSelectEmoji: (emoji: string) => void;
  onClose?: () => void;
  className?: string;
}

export function EmojiPicker({ onSelectEmoji, onClose, className = '' }: EmojiPickerProps) {
  const [activeTab, setActiveTab] = useState<string>('wellness');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Auto-focus search on desktop
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      searchInputRef.current?.focus();
    }
  }, []);

  // Filter emojis based on search query
  const searchResults = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return null;

    const matches: EmojiItem[] = [];
    for (const cat of EMOJI_CATEGORIES) {
      for (const item of cat.emojis) {
        if (
          item.name.toLowerCase().includes(q) ||
          item.keywords.some((k) => k.toLowerCase().includes(q))
        ) {
          if (!matches.some((m) => m.emoji === item.emoji)) {
            matches.push(item);
          }
        }
      }
    }
    return matches;
  }, [searchQuery]);

  const activeCategory = useMemo(() => {
    return EMOJI_CATEGORIES.find((c) => c.id === activeTab) || EMOJI_CATEGORIES[0];
  }, [activeTab]);

  return (
    <div
      className={`bg-white rounded-3xl border border-[#EBE5DF] shadow-xl p-3 flex flex-col space-y-2.5 overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${className}`}
    >
      {/* Header with Search and Close */}
      <div className="flex items-center space-x-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search emojis (e.g. flower, tea, laugh)..."
            className="w-full pl-8 pr-7 py-1.5 bg-[#FAF7F5] border border-[#EBE5DF] rounded-full text-xs text-[#2C2623] placeholder-stone-400 focus:outline-none focus:border-[#FE6CC5] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-stone-400 hover:text-stone-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-full transition-colors"
            title="Close emoji picker"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category Tabs (only when not searching) */}
      {!searchQuery && (
        <div className="flex items-center space-x-1 overflow-x-auto pb-1 border-b border-[#F0ECE7] no-scrollbar">
          {EMOJI_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeTab === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveTab(cat.id)}
                title={cat.label}
                className={`p-1.5 rounded-xl transition-all flex items-center space-x-1 shrink-0 text-xs ${
                  isActive
                    ? 'bg-[#FFF0F7] text-[#FE6CC5] font-semibold border border-[#FDE1EF]'
                    : 'text-stone-500 hover:text-stone-800 hover:bg-[#FAF7F5]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline text-[11px]">{cat.label.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Emoji Grid Area */}
      <div className="h-48 sm:h-56 overflow-y-auto pr-1">
        {searchResults !== null ? (
          <div>
            <div className="pb-1 text-[11px] font-bold text-stone-400 uppercase tracking-wider">
              Search Results ({searchResults.length})
            </div>
            {searchResults.length === 0 ? (
              <div className="py-8 text-center text-xs text-stone-400 space-y-1">
                <p className="text-base">🔍</p>
                <p className="font-semibold text-stone-600">No matching emojis</p>
                <p className="text-[10px] text-stone-400">Try searching for &quot;smile&quot;, &quot;heart&quot;, or &quot;tea&quot;</p>
              </div>
            ) : (
              <div className="grid grid-cols-7 sm:grid-cols-8 gap-1.5 text-xl">
                {searchResults.map((item) => (
                  <button
                    key={`${item.emoji}-${item.name}`}
                    type="button"
                    onClick={() => onSelectEmoji(item.emoji)}
                    title={item.name}
                    className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[#FFF0F7] hover:scale-125 transition-all text-center select-none active:scale-95"
                  >
                    {item.emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="pb-1.5 text-[11px] font-bold text-stone-500 flex items-center justify-between">
              <span>{activeCategory.label}</span>
              <span className="text-[10px] text-stone-400 font-normal">Click to insert</span>
            </div>
            <div className="grid grid-cols-7 sm:grid-cols-8 gap-1.5 text-xl">
              {activeCategory.emojis.map((item) => (
                <button
                  key={`${item.emoji}-${item.name}`}
                  type="button"
                  onClick={() => onSelectEmoji(item.emoji)}
                  title={item.name}
                  className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-[#FFF0F7] hover:scale-125 transition-all text-center select-none active:scale-95"
                >
                  {item.emoji}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Helpful Hint Footer for Laptop Users */}
      <div className="pt-2 border-t border-[#F0ECE7] flex items-center justify-between text-[10px] text-stone-400">
        <span>🌸 Ease &amp; Bloom Keyboard</span>
        <span className="hidden sm:inline text-stone-400">Tip: Win + . or Cmd + Ctrl + Space for OS emoji</span>
      </div>
    </div>
  );
}
