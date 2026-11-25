/**
 * The Explore tabs. Skincare and Beauty stand alone because they are big
 * industries on their own; the rest are grouped (music, movies, TV and
 * celebrity news all live in Entertainment, for example).
 *
 * Every tab gets at least five new stories a day, written by the daily story
 * writer from the sources below, with at least one Nigerian story whenever the
 * Nigerian sources have news that day.
 */
export interface TrendSource {
  /** RSS feed address */
  url: string;
  /** Outlet name shown as a credit (never linked) */
  name: string;
  /** Nigerian outlet or a Nigeria-focused search */
  nigerian: boolean;
  /** For broad feeds: only items whose headline or text matches this */
  match?: RegExp;
}

export interface TrendCategoryMeta {
  key: string;
  label: string;
  emoji: string;
  accent: string;
  /** What belongs in this tab, for the writer */
  brief: string;
  sources: TrendSource[];
  /** Photo search used when a story's own photo search finds nothing */
  fallbackImageQuery: string;
  /** How old an item can be (news goes stale fast; beauty and food don't). Default 2 days. */
  maxAgeDays?: number;
}

const HAIR = /\b(hair|braid|braids|wig|wigs|curl|curls|curly|locs|edges|scalp|cornrow|afro|bob|bangs|ponytail)\b/i;
const SKIN = /\b(skin|skincare|serum|spf|sunscreen|acne|moisturi[sz]er|retinol|eczema|hyperpigmentation|cleanser|complexion)\b/i;
const MAKEUP = /\b(makeup|make-up|lipstick|lip|blush|mascara|foundation|nails?|manicure|fragrance|perfume|beauty|eyeliner|brows?)\b/i;
const STYLE = /\b(fashion|outfit|dress|gown|style|styled|wore|wears|bag|bags|handbag|designer|runway|look|looks|aso[- ]?ebi|ankara)\b/i;
const FOOD = /\b(recipe|recipes|food|cook|cooking|dish|meal|kitchen|restaurant|baking|jollof)\b/i;
const MONEY = /\b(money|salary|salaries|job|jobs|career|work|business|naira|savings|budget|rent|loan|founder|startup|price|prices)\b/i;
const MUSIC_FILM = /\b(album|song|music|artist|artiste|concert|film|movie|series|nollywood|afrobeats|tour|award|show)\b/i;

/** Google News search in the Nigerian edition (headlines only, so used to add Nigerian coverage) */
const ngNews = (query: string, name = 'Google News Nigeria'): TrendSource => ({
  url: `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-NG&gl=NG&ceid=NG:en`,
  name,
  nigerian: true,
});

export const TREND_CATEGORIES: TrendCategoryMeta[] = [
  {
    key: 'NEWS',
    label: 'News',
    emoji: '📰',
    accent: '#D7DDEA',
    brief: 'Important news from Nigeria, Africa and the world that women in our community would want to know about.',
    sources: [
      { url: 'https://www.premiumtimesng.com/feed', name: 'Premium Times', nigerian: true },
      { url: 'https://punchng.com/feed/', name: 'Punch', nigerian: true },
      { url: 'https://www.vanguardngr.com/feed/', name: 'Vanguard', nigerian: true },
      { url: 'https://www.legit.ng/rss/all.rss', name: 'Legit.ng', nigerian: true },
      { url: 'https://feeds.bbci.co.uk/news/world/africa/rss.xml', name: 'BBC News Africa', nigerian: false },
      { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', name: 'BBC News', nigerian: false },
      { url: 'https://www.aljazeera.com/xml/rss/all.xml', name: 'Al Jazeera', nigerian: false },
    ],
    fallbackImageQuery: 'newspaper',
  },
  {
    key: 'ENTERTAINMENT',
    label: 'Entertainment',
    emoji: '🎬',
    accent: '#D9D2EA',
    brief: 'Music, movies, TV, Nollywood, Afrobeats and celebrity news.',
    sources: [
      { url: 'https://notjustok.com/feed/', name: 'notJustOk', nigerian: true },
      { url: 'https://www.bellanaija.com/feed/', name: 'BellaNaija', nigerian: true },
      { url: 'https://www.thenativemag.com/feed/', name: 'The Native', nigerian: true },
      { url: 'https://www.zikoko.com/feed/', name: 'Zikoko', nigerian: true, match: MUSIC_FILM },
      ngNews('Nollywood OR Afrobeats OR "BBNaija"'),
      { url: 'https://variety.com/feed/', name: 'Variety', nigerian: false },
      { url: 'https://www.billboard.com/feed/', name: 'Billboard', nigerian: false },
      { url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml', name: 'BBC Entertainment', nigerian: false },
    ],
    fallbackImageQuery: 'cinema popcorn',
  },
  {
    key: 'SKINCARE',
    label: 'Skincare',
    emoji: '🧴',
    accent: '#F3B8D4',
    brief: 'Skincare news, ingredients, routines and product trends, especially for melanin-rich skin.',
    sources: [
      { url: 'https://www.bellanaija.com/category/beauty/feed/', name: 'BellaNaija Beauty', nigerian: true },
      ngNews('skincare Nigeria'),
      { url: 'https://www.allure.com/feed/rss', name: 'Allure', nigerian: false },
      { url: 'https://www.glamourmagazine.co.uk/feed/rss', name: 'Glamour UK', nigerian: false },
      { url: 'https://www.refinery29.com/en-us/beauty/rss.xml', name: 'Refinery29', nigerian: false },
      { url: 'https://www.popsugar.com/beauty/feed', name: 'Popsugar Beauty', nigerian: false, match: SKIN },
      { url: 'https://www.elle.com/rss/all.xml/', name: 'Elle', nigerian: false, match: SKIN },
      { url: 'https://www.cosmopolitan.com/rss/all.xml/', name: 'Cosmopolitan', nigerian: false, match: SKIN },
    ],
    fallbackImageQuery: 'skincare products',
    maxAgeDays: 5,
  },
  {
    key: 'BEAUTY',
    label: 'Beauty',
    emoji: '💄',
    accent: '#F7C6DA',
    brief: 'Makeup, nails, fragrance and beauty industry news.',
    sources: [
      { url: 'https://www.bellanaija.com/category/beauty/feed/', name: 'BellaNaija Beauty', nigerian: true },
      ngNews('makeup OR beauty Lagos'),
      { url: 'https://www.allure.com/feed/rss', name: 'Allure', nigerian: false },
      { url: 'https://www.glamour.com/feed/rss', name: 'Glamour', nigerian: false },
      { url: 'https://www.harpersbazaar.com/rss/all.xml/', name: "Harper's Bazaar", nigerian: false },
      { url: 'https://www.popsugar.com/beauty/feed', name: 'Popsugar Beauty', nigerian: false, match: MAKEUP },
      { url: 'https://www.cosmopolitan.com/rss/all.xml/', name: 'Cosmopolitan', nigerian: false, match: MAKEUP },
    ],
    fallbackImageQuery: 'makeup brushes',
    maxAgeDays: 5,
  },
  {
    key: 'HAIR_WIGS',
    label: 'Hair & Wigs',
    emoji: '💇🏽‍♀️',
    accent: '#E8C8B8',
    brief: 'Haircare, natural hair, braids, wigs and hair trends.',
    sources: [
      ngNews('wigs OR braids OR "natural hair"'),
      { url: 'https://www.bellanaija.com/category/beauty/feed/', name: 'BellaNaija Beauty', nigerian: true },
      { url: 'https://www.essence.com/feed/', name: 'Essence', nigerian: false, match: HAIR },
      { url: 'https://www.allure.com/feed/rss', name: 'Allure', nigerian: false, match: HAIR },
      { url: 'https://www.popsugar.com/beauty/feed', name: 'Popsugar Beauty', nigerian: false, match: HAIR },
      { url: 'https://www.elle.com/rss/all.xml/', name: 'Elle', nigerian: false, match: HAIR },
      { url: 'https://www.cosmopolitan.com/rss/all.xml/', name: 'Cosmopolitan', nigerian: false, match: HAIR },
    ],
    fallbackImageQuery: 'braided hair',
    maxAgeDays: 7,
  },
  {
    key: 'FASHION',
    label: 'Fashion & Bags',
    emoji: '👗',
    accent: '#E3D3C4',
    brief: 'Fashion, style, designers, bags and accessories.',
    sources: [
      { url: 'https://www.bellanaija.com/category/style/feed/', name: 'BellaNaija Style', nigerian: true },
      ngNews('fashion Lagos OR Ankara OR "Nigerian designer"'),
      { url: 'https://www.vogue.com/feed/rss', name: 'Vogue', nigerian: false },
      { url: 'https://www.harpersbazaar.com/rss/all.xml/', name: "Harper's Bazaar", nigerian: false, match: STYLE },
      { url: 'https://www.elle.com/rss/all.xml/', name: 'Elle', nigerian: false, match: STYLE },
    ],
    fallbackImageQuery: 'fashion clothing rack',
    maxAgeDays: 5,
  },
  {
    key: 'FOOD',
    label: 'Food & Recipes',
    emoji: '🍲',
    accent: '#F1D9B8',
    brief: 'Recipes, food trends and food news, from Nigerian kitchens and around the world.',
    sources: [
      { url: 'https://www.sisijemimah.com/feed/', name: 'Sisi Jemimah', nigerian: true },
      { url: 'https://www.kitchenbutterfly.com/feed/', name: 'Kitchen Butterfly', nigerian: true },
      ngNews('jollof OR "Nigerian food" OR "Nigerian recipe" OR suya'),
      { url: 'https://www.bonappetit.com/feed/rss', name: 'Bon Appétit', nigerian: false },
      { url: 'https://www.epicurious.com/feed/rss', name: 'Epicurious', nigerian: false },
      { url: 'https://www.bbcgoodfood.com/feed', name: 'BBC Good Food', nigerian: false },
      { url: 'https://www.zikoko.com/feed/', name: 'Zikoko', nigerian: true, match: FOOD },
    ],
    fallbackImageQuery: 'cooking food',
    maxAgeDays: 5,
  },
  {
    key: 'HEALTH',
    label: 'Health & Wellness',
    emoji: '🩺',
    accent: '#CFE3D8',
    brief: "Women's health, mental health, fitness and wellbeing news.",
    sources: [
      { url: 'https://nigeriahealthwatch.com/feed/', name: 'Nigeria Health Watch', nigerian: true },
      ngNews('women health Nigeria'),
      { url: 'https://feeds.bbci.co.uk/news/health/rss.xml', name: 'BBC Health', nigerian: false },
      { url: 'https://www.self.com/feed/rss', name: 'SELF', nigerian: false },
      { url: 'https://www.womenshealthmag.com/rss/all.xml/', name: "Women's Health", nigerian: false },
      { url: 'https://www.cosmopolitan.com/rss/all.xml/', name: 'Cosmopolitan', nigerian: false, match: /\b(health|period|periods|fertility|pregnan\w*|anxiety|therapy|sleep|workout|wellness)\b/i },
    ],
    fallbackImageQuery: 'yoga wellness',
  },
  {
    key: 'MONEY',
    label: 'Money & Career',
    emoji: '💼',
    accent: '#E6E1C8',
    brief: 'Money, prices, business, jobs, careers and women in business.',
    sources: [
      { url: 'https://businessday.ng/feed/', name: 'BusinessDay', nigerian: true },
      { url: 'https://www.zikoko.com/feed/', name: 'Zikoko', nigerian: true, match: MONEY },
      ngNews('naira OR "cost of living" OR "Nigerian women" business'),
      { url: 'https://feeds.bbci.co.uk/news/business/rss.xml', name: 'BBC Business', nigerian: false },
    ],
    fallbackImageQuery: 'laptop office desk',
  },
];

export const TREND_CATEGORY_KEYS = TREND_CATEGORIES.map((c) => c.key);

/** Tabs that were merged into the new ones, so old stories keep a home */
export const MERGED_CATEGORIES: Record<string, string> = {
  NAILS: 'BEAUTY',
  BAGS: 'FASHION',
  CELEBRITY: 'ENTERTAINMENT',
  MUSIC: 'ENTERTAINMENT',
};

export function trendCategory(key: string): TrendCategoryMeta {
  const resolved = MERGED_CATEGORIES[key] || key;
  return (
    TREND_CATEGORIES.find((c) => c.key === resolved) || {
      key,
      label: 'Trend',
      emoji: '📰',
      accent: '#EBE5DF',
      brief: '',
      sources: [],
      fallbackImageQuery: 'magazine',
    }
  );
}
