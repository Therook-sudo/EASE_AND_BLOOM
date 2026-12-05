import { create } from 'zustand';

export interface UserProfile {
  username: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  dmPrivacy?: 'EVERYONE' | 'MUTUAL_FOLLOWS' | 'CLOSED';
  pushEnabled?: boolean;
  quietHoursStart?: string | null;
  quietHoursEnd?: string | null;
  reputationScore?: number;
}

export interface AuthUser {
  id: string;
  email: string;
  role: 'MEMBER' | 'MODERATOR' | 'CRISIS_LEAD' | 'SUPER_ADMIN';
  quizVerified: boolean;
  quizCompletedAt?: string | null;
  /** Optional email choices; account and safety email is always on. */
  emailCommunityActivity?: boolean;
  emailWeeklyDigest?: boolean;
  profile: UserProfile;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  /** True once the saved sign-in has been checked (so screens don't flash the signed-out view) */
  isReady: boolean;
  isAuthModalOpen: boolean;
  authModalTab: 'login' | 'register';
  isQuizModalOpen: boolean;
  isProfileModalOpen: boolean;

  setAuth: (user: AuthUser, token: string) => void;
  logout: () => void;
  setQuizVerified: (verified: boolean) => void;
  updateUser: (updates: Partial<AuthUser>) => void;
  updateProfile: (profile: Partial<UserProfile>) => void;
  openAuthModal: (tab?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  openQuizModal: () => void;
  closeQuizModal: () => void;
  openProfileModal: () => void;
  closeProfileModal: () => void;
  initialize: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isReady: false,
  isAuthModalOpen: false,
  authModalTab: 'register',
  isQuizModalOpen: false,
  isProfileModalOpen: false,

  setAuth: (user, token) => {
    const verifiedUser = { ...user, quizVerified: true };
    if (typeof window !== 'undefined') {
      localStorage.setItem('ease_bloom_token', token);
      localStorage.setItem('ease_bloom_user', JSON.stringify(verifiedUser));
    }
    set({ user: verifiedUser, token, isAuthenticated: true, isAuthModalOpen: false, isQuizModalOpen: false });
  },

  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('ease_bloom_token');
      localStorage.removeItem('ease_bloom_user');
    }
    set({ user: null, token: null, isAuthenticated: false, isProfileModalOpen: false, isQuizModalOpen: false });
  },

  setQuizVerified: (verified) => {
    set((state) => {
      if (!state.user) return state;
      const updatedUser = { ...state.user, quizVerified: verified };
      if (typeof window !== 'undefined') {
        localStorage.setItem('ease_bloom_user', JSON.stringify(updatedUser));
      }
      return { user: updatedUser, isQuizModalOpen: false };
    });
  },

  updateUser: (updates) => {
    set((state) => {
      if (!state.user) return state;
      const updatedUser = { ...state.user, ...updates };
      if (typeof window !== 'undefined') {
        localStorage.setItem('ease_bloom_user', JSON.stringify(updatedUser));
      }
      return { user: updatedUser };
    });
  },

  updateProfile: (updatedProfile) => {
    set((state) => {
      if (!state.user) return state;
      const updatedUser = {
        ...state.user,
        profile: { ...state.user.profile, ...updatedProfile },
      };
      if (typeof window !== 'undefined') {
        localStorage.setItem('ease_bloom_user', JSON.stringify(updatedUser));
      }
      return { user: updatedUser };
    });
  },

  openAuthModal: (tab = 'register') => set({ isAuthModalOpen: true, authModalTab: tab }),
  closeAuthModal: () => set({ isAuthModalOpen: false }),
  openQuizModal: () => set({ isQuizModalOpen: true }),
  closeQuizModal: () => set({ isQuizModalOpen: false }),
  openProfileModal: () => set({ isProfileModalOpen: true }),
  closeProfileModal: () => set({ isProfileModalOpen: false }),

  initialize: () => {
    // Whatever happens below, we now know whether she's signed in
    setTimeout(() => set({ isReady: true }), 0);
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('ease_bloom_token');
      const userJson = localStorage.getItem('ease_bloom_user');
      if (token && userJson) {
        try {
          const user = JSON.parse(userJson);
          set({ user, token, isAuthenticated: true });
        } catch {
          localStorage.removeItem('ease_bloom_token');
          localStorage.removeItem('ease_bloom_user');
        }
      }
    }
  },
}));
