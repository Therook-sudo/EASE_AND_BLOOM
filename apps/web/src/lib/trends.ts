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
  { key: 'NEWS', label: 'News', emoji: '📰', accent: '#D7DDEA' },
  { key: 'ENTERTAINMENT', label: 'Entertainment', emoji: '🎬', accent: '#D9D2EA' },
  { key: 'SKINCARE', label: 'Skincare', emoji: '🧴', accent: '#F3B8D4' },
  { key: 'BEAUTY', label: 'Beauty', emoji: '💄', accent: '#F7C6DA' },
  { key: 'HAIR_WIGS', label: 'Hair & Wigs', emoji: '💇🏽‍♀️', accent: '#E8C8B8' },
  { key: 'FASHION', label: 'Fashion & Bags', emoji: '👗', accent: '#E3D3C4' },
  { key: 'FOOD', label: 'Food & Recipes', emoji: '🍲', accent: '#F1D9B8' },
  { key: 'HEALTH', label: 'Health & Wellness', emoji: '🩺', accent: '#CFE3D8' },
  { key: 'MONEY', label: 'Money & Career', emoji: '💼', accent: '#E6E1C8' },
];

export const FOR_YOU_KEY = 'FOR_YOU';

export function trendCategory(key: string): TrendCategoryMeta {
  return (
    TREND_CATEGORIES.find((c) => c.key === key) || {
      key,
      label: 'Trend',
      emoji: '📰',
      accent: '#F3B8D4',
    }
  );
}
