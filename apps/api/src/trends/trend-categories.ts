/**
 * The Explore tabs. Skincare and Beauty stay standalone because they are big
 * industries on their own; the rest are grouped the way the founder sketched.
 */
export interface TrendCategoryMeta {
  key: string;
  label: string;
  emoji: string;
  accent: string;
  /** Google News search used by the daily refresh. */
  feedQuery: string;
  /**
   * Licensed Unsplash photos used when a news story has no image we can safely
   * show. Publisher photos are never hotlinked, so every card stays warm and
   * credited without any copyright risk. Several per category keep a tab of
   * fresh stories from looking repetitive.
   */
  fallbackImages: string[];
}

const unsplash = (id: string) =>
  `https://images.unsplash.com/${id}?w=900&auto=format&fit=crop&q=80`;

export const TREND_CATEGORIES: TrendCategoryMeta[] = [
  {
    key: 'SKINCARE',
    label: 'Skincare',
    emoji: '🧴',
    accent: '#F3B8D4',
    feedQuery: 'skincare trends',
    fallbackImages: [
      unsplash('photo-1556228578-8c89e6adf883'),
      unsplash('photo-1570172619644-dfd03ed5d881'),
      unsplash('photo-1598440947619-2c35fc9aa908'),
      unsplash('photo-1612817288484-6f916006741a'),
      unsplash('photo-1515377905703-c4788e51af15'),
    ],
  },
  {
    key: 'BEAUTY',
    label: 'Beauty',
    emoji: '💄',
    accent: '#F7C6DA',
    feedQuery: 'beauty makeup trends',
    fallbackImages: [
      unsplash('photo-1522335789203-aabd1fc54bc9'),
      unsplash('photo-1512496015851-a90fb38ba796'),
      unsplash('photo-1487412947147-5cebf100ffc2'),
      unsplash('photo-1526045478516-99145907023c'),
      unsplash('photo-1596462502278-27bfdc403348'),
    ],
  },
  {
    key: 'HAIR_WIGS',
    label: 'Hair & Wigs',
    emoji: '💇🏽‍♀️',
    accent: '#E8C8B8',
    feedQuery: 'hair trends wigs',
    fallbackImages: [
      unsplash('photo-1522337360788-8b13dee7a37e'),
      unsplash('photo-1560869713-7d0a29430803'),
      unsplash('photo-1605980776566-0486c3ac7617'),
      unsplash('photo-1595959183082-7b570b7e08e2'),
      unsplash('photo-1524250502761-1ac6f2e30d43'),
    ],
  },
  {
    key: 'NAILS',
    label: 'Nails',
    emoji: '💅',
    accent: '#F4C4D8',
    feedQuery: 'nail art trends',
    fallbackImages: [
      unsplash('photo-1604654894610-df63bc536371'),
      unsplash('photo-1610992015732-2449b76344bc'),
      unsplash('photo-1632345031435-8727f6897d53'),
      unsplash('photo-1519014816548-bf5fe059798b'),
      unsplash('photo-1607779097040-26e80aa78e66'),
    ],
  },
  {
    key: 'FASHION',
    label: 'Fashion',
    emoji: '👗',
    accent: '#E3D3C4',
    feedQuery: 'fashion trends',
    fallbackImages: [
      unsplash('photo-1483985988355-763728e1935b'),
      unsplash('photo-1490481651871-ab68de25d43d'),
      unsplash('photo-1445205170230-053b83016050'),
      unsplash('photo-1529139574466-a303027c1d8b'),
      unsplash('photo-1487222477894-8943e31ef7b2'),
    ],
  },
  {
    key: 'BAGS',
    label: 'Bags',
    emoji: '👜',
    accent: '#DCCBB8',
    feedQuery: 'handbag trends',
    fallbackImages: [
      unsplash('photo-1584917865442-de89df76afd3'),
      unsplash('photo-1548036328-c9fa89d128fa'),
      unsplash('photo-1553062407-98eeb64c6a62'),
      unsplash('photo-1590874103328-eac38a683ce7'),
      unsplash('photo-1566150905458-1bf1fc113f0d'),
    ],
  },
  {
    key: 'CELEBRITY',
    label: 'Celebrity',
    emoji: '✨',
    accent: '#EAD6E6',
    feedQuery: 'celebrity news',
    fallbackImages: [
      unsplash('photo-1494790108377-be9c29b29330'),
      unsplash('photo-1524504388940-b1c1722653e1'),
      unsplash('photo-1534528741775-53994a69daeb'),
      unsplash('photo-1517841905240-472988babdf9'),
      unsplash('photo-1531123897727-8f129e1688ce'),
    ],
  },
  {
    key: 'MUSIC',
    label: 'Music',
    emoji: '🎵',
    accent: '#D9D2EA',
    feedQuery: 'music news',
    fallbackImages: [
      unsplash('photo-1493225457124-a3eb161ffa5f'),
      unsplash('photo-1511671782779-c97d3d27a1d4'),
      unsplash('photo-1470225620780-dba8ba36b745'),
      unsplash('photo-1506157786151-b8491531f063'),
      unsplash('photo-1516280440614-37939bbacd81'),
    ],
  },
  {
    key: 'FOOD',
    label: 'Food',
    emoji: '🍲',
    accent: '#F1D9B8',
    feedQuery: 'food trends recipes',
    fallbackImages: [
      unsplash('photo-1504674900247-0877df9cc836'),
      unsplash('photo-1546069901-ba9599a7e63c'),
      unsplash('photo-1512621776951-a57141f2eefd'),
      unsplash('photo-1490645935967-10de6ba17061'),
      unsplash('photo-1467003909585-2f8a72700288'),
    ],
  },
];

export const TREND_CATEGORY_KEYS = TREND_CATEGORIES.map((c) => c.key);

export function trendCategory(key: string): TrendCategoryMeta {
  return (
    TREND_CATEGORIES.find((c) => c.key === key) || {
      key,
      label: 'Trend',
      emoji: '🌸',
      accent: '#F3B8D4',
      feedQuery: '',
      fallbackImages: [unsplash('photo-1490750967868-88aa4486c946')],
    }
  );
}
