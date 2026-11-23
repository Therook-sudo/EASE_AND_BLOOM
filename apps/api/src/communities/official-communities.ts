/**
 * The official Ease & Bloom communities, in the order they're listed.
 * The API makes sure these exist (and match this file) every time it starts,
 * so editing this list and deploying is how communities are added or changed.
 * Slugs must never change once live — they're how existing rows are matched.
 */
export interface OfficialCommunity {
  slug: string;
  name: string;
  description: string;
  iconEmoji: string;
  /** Soft circle colour behind the picture */
  color: string;
  section?: string;
  /** Posts stay inside this community instead of also showing on the main feed */
  keepPostsInside?: boolean;
}

export const SPECIALS_SECTION = 'Ease and Bloom Specials';

export const OFFICIAL_COMMUNITIES: OfficialCommunity[] = [
  { slug: 'periods', name: 'Periods', description: 'Cramps, cycles and everything in between', iconEmoji: '🩸', color: '#FDE2E4' },
  { slug: 'perimenopause-and-menopause', name: 'Perimenopause and Menopause', description: 'Hot flashes, hormones and honest talk', iconEmoji: '🔥', color: '#EDE4F7' },
  { slug: 'mental-health-matters', name: 'Mental Health Matters', description: "A safe space for how you're really doing", iconEmoji: '🧠', color: '#E3EEFB' },
  { slug: 'rant-room', name: 'Rant Room', description: 'A place to complain about your day', iconEmoji: '😤', color: '#FFE5D9' },
  { slug: 'body-care-and-wellness-check', name: 'Body Care and Wellness Check', description: 'Check-ins, self-care and feeling good in your body', iconEmoji: '🧴', color: '#E2F3EA' },
  { slug: 'love-life', name: 'Love Life', description: 'Dating, relationships and matters of the heart', iconEmoji: '💕', color: '#FCE4EF' },
  { slug: 'glow-up-club-and-beauty', name: 'Glow Up Club & Beauty', description: 'Skincare, makeup and glow-up wins', iconEmoji: '💄', color: '#FFF3D6' },
  { slug: 'career-and-entrepreneurship', name: 'Career & Entrepreneurship', description: 'Work, hustle and big dreams', iconEmoji: '💼', color: '#E6E9F5' },
  { slug: 'exercise', name: 'Exercise', description: 'Workouts, walks and moving your body', iconEmoji: '🏃🏾‍♀️', color: '#DFF2EE' },
  { slug: 'fertility-and-ivf-journey', name: 'Fertility & IVF Journey', description: 'Support for every step of trying to conceive', iconEmoji: '🧪', color: '#E8F4DF' },
  { slug: 'pregnancy', name: 'Pregnancy', description: 'Bumps, cravings and baby prep', iconEmoji: '🤰🏾', color: '#FDE8DD' },
  { slug: 'pregnancy-loss-support', name: 'Pregnancy Loss Support', description: 'Gentle support through loss and grief', iconEmoji: '🕊️', color: '#ECEAF2' },
  { slug: 'motherhood', name: 'Motherhood', description: 'The joys and chaos of raising little ones', iconEmoji: '🤱🏾', color: '#FBE6EA' },
  { slug: 'meme-queens', name: 'Meme Queens', description: 'Memes, jokes and things that made you laugh', iconEmoji: '😂', color: '#FFF1CC' },
  { slug: 'foodie', name: 'Foodie', description: 'Recipes, cravings and food pics', iconEmoji: '🍽️', color: '#FFE9D6' },
  { slug: 'book-club', name: 'Book club', description: "What you're reading and what's next", iconEmoji: '📚', color: '#E9E3F5' },
  { slug: 'pet-lovers', name: 'Pet Lovers', description: 'Fur babies, cute pics and pet stories', iconEmoji: '🐾', color: '#F3E9DE' },
  { slug: 'party-planners', name: 'Party Planners', description: 'Ideas for birthdays, parties and celebrations', iconEmoji: '🎉', color: '#FDE3F1' },
  { slug: 'playlist-club', name: 'Playlist Club', description: 'Songs on repeat and playlists to share', iconEmoji: '🎶', color: '#E1EEF7' },
  { slug: 'gamer-girls', name: 'Gamer Girls', description: "Games you're playing and gamer chat", iconEmoji: '🎮', color: '#E7E4FA' },
  { slug: 'game-night', name: 'Game Night', description: 'Board games, card games and fun nights in', iconEmoji: '🎲', color: '#E0F2F1', keepPostsInside: true },
  { slug: 'movie-lovers', name: 'Movie Lovers', description: 'Films, series and what to watch next', iconEmoji: '🎬', color: '#FCE8E6' },
  { slug: 'fashion-and-style-inspo', name: 'Fashion and style inspo', description: 'Outfits, trends and style ideas', iconEmoji: '👗', color: '#F7E6F4' },
  { slug: 'crochet-stars', name: 'Crochet Stars', description: 'Patterns, projects and yarn love', iconEmoji: '🧶', color: '#FFEAE0' },
  {
    slug: 'ease-and-bloom-podcast-lounge',
    name: 'Ease&Bloom Podcast Lounge',
    description: 'Talk about your favorite Ease&Bloom pod episode',
    iconEmoji: '🎙️',
    color: '#FCE4F3',
    section: SPECIALS_SECTION,
  },
  {
    slug: 'events-and-talks',
    name: 'Events and Talks',
    description: 'Ease&Bloom events, talks and meetups',
    iconEmoji: '🎟️',
    color: '#EFE4FA',
    section: SPECIALS_SECTION,
  },
];
