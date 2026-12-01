import { create } from 'zustand';

import { apiClient, registerTokenGetter } from '@/services/apiClient';
import { deleteSecureItem, getSecureItem, setSecureItem } from '@/services/secureStorage';
import { User } from '@/types/seeforme';

const TOKEN_KEY = 'seeforme_access_token';
const USER_KEY = 'seeforme_user_profile';
const ONBOARDING_KEY = 'seeforme_onboarding_done';

interface AuthState {
  token: string | null;
  user: User | null;
  isHydrated: boolean;
  hasCompletedOnboarding: boolean;
  hydrate: () => Promise<void>;
  setSession: (token: string, user: User) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  startGuestMode: (preferredLanguage?: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  registerTokenGetter(() => get().token);

  return {
    token: null,
    user: null,
    isHydrated: false,
    hasCompletedOnboarding: false,

    hydrate: async () => {
      try {
        const [token, userJson, onboardingDone] = await Promise.all([
          getSecureItem(TOKEN_KEY),
          getSecureItem(USER_KEY),
          getSecureItem(ONBOARDING_KEY),
        ]);
        const user = userJson ? (JSON.parse(userJson) as User) : null;
        set({
          token,
          user,
          hasCompletedOnboarding: onboardingDone === 'true',
          isHydrated: true,
        });
      } catch {
        set({ isHydrated: true });
      }
    },

    setSession: async (token, user) => {
      await Promise.all([
        setSecureItem(TOKEN_KEY, token),
        setSecureItem(USER_KEY, JSON.stringify(user)),
      ]);
      set({ token, user });
    },

    completeOnboarding: async () => {
      await setSecureItem(ONBOARDING_KEY, 'true');
      set({ hasCompletedOnboarding: true });
    },

    startGuestMode: async (preferredLanguage = 'en') => {
      try {
        const res = await apiClient.guestSession({
          device_name: 'Mobile Device',
          preferred_language: preferredLanguage,
        });
        await get().setSession(res.access_token, res.user);
      } catch {
        // Offline local guest profile so user can still inspect UI/onboarding
        const localGuest: User = {
          id: 'local-guest',
          email: 'guest@local.seeforme',
          full_name: 'Guest',
          is_active: true,
          is_guest: true,
          created_at: new Date().toISOString(),
        };
        set({ token: null, user: localGuest });
      }
    },

    logout: async () => {
      try {
        if (get().token) {
          await apiClient.logout();
        }
      } catch {
        // Clear local session regardless of network availability
      }
      await Promise.all([deleteSecureItem(TOKEN_KEY), deleteSecureItem(USER_KEY)]);
      set({ token: null, user: null });
    },
  };
});
