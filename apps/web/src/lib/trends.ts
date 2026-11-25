/**
 * The Explore trend tabs. Kept in the web app too so the tabs render instantly
 * and never jump while `/trends/categories` loads.
 */
export interface TrendCategoryMeta {
  key: string;
  label: string;
  emoji: string;
  accent: string;
}

export const TREND_CATEGORIES: TrendCategoryMeta[] = [
  { key: 'SKINCARE', label: 'Skincare', emoji: '🧴', accent: '#F3B8D4' },
  { key: 'BEAUTY', label: 'Beauty', emoji: '💄', accent: '#F7C6DA' },
  { key: 'HAIR_WIGS', label: 'Hair & Wigs', emoji: '💇🏽‍♀️', accent: '#E8C8B8' },
  { key: 'NAILS', label: 'Nails', emoji: '💅', accent: '#F4C4D8' },
  { key: 'FASHION', label: 'Fashion', emoji: '👗', accent: '#E3D3C4' },
  { key: 'BAGS', label: 'Bags', emoji: '👜', accent: '#DCCBB8' },
  { key: 'CELEBRITY', label: 'Celebrity', emoji: '✨', accent: '#EAD6E6' },
  { key: 'MUSIC', label: 'Music', emoji: '🎵', accent: '#D9D2EA' },
  { key: 'FOOD', label: 'Food', emoji: '🍲', accent: '#F1D9B8' },
];

export const FOR_YOU_KEY = 'FOR_YOU';

export function trendCategory(key: string): TrendCategoryMeta {
  return (
    TREND_CATEGORIES.find((c) => c.key === key) || {
      key,
      label: 'Trend',
      emoji: '🌸',
      accent: '#F3B8D4',
    }
  );
}
