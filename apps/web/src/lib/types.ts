export interface PostAuthor {
  id?: string;
  displayName: string;
  username: string;
  avatarUrl?: string | null;
  isAnonymous: boolean;
  quizVerified: boolean;
  role?: string;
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
  mediaUrls: string[];
  isAnonymous: boolean;
  author: PostAuthor;
  tags: PostTag[];
  poll?: PostPoll | null;
  communityNotes?: CommunityNote[];
  likesCount: number;
  hugsCount: number;
  commentsCount: number;
  bookmarksCount: number;
  hasLiked?: boolean;
  hasSentHug?: boolean;
  hasBookmarked?: boolean;
  createdAt: string;
}
