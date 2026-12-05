export interface PostAuthor {
  id?: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
  isAnonymous: boolean;
  quizVerified: boolean;
  role?: string;
  /** Signed-out visitors: the real name is withheld and shown blurred */
  isHidden?: boolean;
}

export interface PostTag {
  id: string;
  name: string;
  slug: string;
}

export interface PollOption {
  id: string;
  optionText: string;
  votesCount: number;
  percentage: number;
}

export interface PostPoll {
  id: string;
  question: string;
  expiresAt: string;
  totalVotes: number;
  hasEnded: boolean;
  userVotedOptionId?: string | null;
  options: PollOption[];
}

export type NoteClassification =
  | 'MISLEADING_MEDICAL_CLAIM'
  | 'MISSING_CONTEXT'
  | 'HELPFUL_CLARIFICATION';

export type NoteStatus =
  | 'NEEDS_MORE_RATINGS'
  | 'CURRENTLY_RATED_HELPFUL'
  | 'NOT_HELPFUL';

export type NoteRatingValue = 'HELPFUL' | 'SOMEWHAT_HELPFUL' | 'NOT_HELPFUL';

export interface CommunityNote {
  id: string;
  postId: string;
  authorId?: string;
  summary: string;
  sourceUrl: string;
  classification: NoteClassification;
  status: NoteStatus;
  helpfulScore: number;
  helpfulPercentage: number;
  somewhatPercentage?: number;
  notHelpfulPercentage?: number;
  totalRatings?: number;
  helpfulCount?: number;
  somewhatCount?: number;
  notHelpfulCount?: number;
  userRating?: NoteRatingValue | null;
  userReasons?: string[];
  createdAt: string;
  post?: {
    id: string;
    content: string;
    isAnonymous: boolean;
    authorDisplayName: string;
  };
}

export interface Post {
  id: string;
  content: string;
  contentWarning?: string | null;
  /** True only when the requesting member wrote this post (incl. anonymous). */
  isMine?: boolean;
  mediaUrls: string[];
  isAnonymous: boolean;
  author: PostAuthor;
  tags: PostTag[];
  communityId?: string | null;
  /** The community it was posted in, shown as a label on the main feed */
  community?: { id: string; name: string; slug: string; iconEmoji: string } | null;
  poll?: PostPoll | null;
  communityNotes?: CommunityNote[];
  likesCount: number;
  hugsCount: number;
  commentsCount: number;
  bookmarksCount: number;
  sharesCount?: number;
  hasLiked?: boolean;
  hasSentHug?: boolean;
  hasBookmarked?: boolean;
  createdAt: string;
  editedAt?: string | null;
  /** Pinned to the top of the home feed (e.g. the December Challenge question) */
  isPinned?: boolean;
  /** What a pinned post is for: the welcome post, or today's challenge question */
  pinKind?: 'welcome' | 'challenge' | null;
}

/** A short editorial story in Explore — "Trends for you". */
export interface Trend {
  id: string;
  slug: string;
  category: string;
  categoryLabel: string;
  categoryEmoji: string;
  categoryAccent: string;
  title: string;
  summary: string;
  imageUrl?: string | null;
  /** "Photographer / Flickr" */
  imageCredit?: string | null;
  /** "CC BY 2.0" */
  imageLicense?: string | null;
  /** Outlets the story was written from (names only, never links) */
  sourceNames?: string[];
  isNigerian?: boolean;
  sourcePublishedAt?: string | null;
  publishedAt: string;
  isFeatured: boolean;
  commentsCount: number;
}

export interface TrendComment {
  id: string;
  trendId: string;
  parentCommentId?: string | null;
  content: string;
  mediaUrl?: string | null;
  isMine?: boolean;
  editedAt?: string | null;
  createdAt: string;
  author: {
    id?: string;
    displayName: string;
    username: string;
    avatarUrl?: string | null;
    quizVerified: boolean;
    role?: string;
  };
  replies?: TrendComment[];
}

export interface TrendingHashtag {
  name: string;
  slug: string;
  score: number;
  postsCount: number;
  likesCount: number;
  trend: 'hot' | 'rising' | 'steady';
}

export interface CommunitySummary {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  guidelines?: string | undefined;
  iconEmoji?: string;
  bannerColor?: string;
  /** Heading this community sits under in the list, e.g. "Ease and Bloom Specials" */
  section?: string | null;
  postsCount: number;
  isJoined: boolean;
  isOwner: boolean;
  creator: { username: string; displayName: string };
}

export interface FollowCard {
  userId: string;
  username: string;
  displayName: string;
  bio?: string;
  avatarUrl?: string | null;
  isMe: boolean;
}

export interface Comment {
  id: string;
  postId: string;
  parentCommentId?: string | null;
  content: string;
  isAnonymous: boolean;
  author: PostAuthor;
  likesCount: number;
  hasLiked?: boolean;
  isMine?: boolean;
  editedAt?: string | null;
  /** Optional photo shared with the reply */
  mediaUrl?: string | null;
  createdAt: string;
  replies?: Comment[];
}

export interface ConversationParticipantInfo {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  isMutual: boolean;
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  mediaUrl?: string | null;
  isMine: boolean;
  sender?: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  };
  createdAt: string;
}

export interface Conversation {
  id: string;
  lastMessageAt: string;
  unreadCount: number;
  otherParticipant: ConversationParticipantInfo | null;
  lastMessage?: {
    id: string;
    content: string;
    senderId: string;
    isMine: boolean;
    createdAt: string;
  } | null;
}

export interface MutualSister {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string | null;
  dmPrivacy?: string;
}
