import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { apiClient } from '@/services/apiClient';
import { LanguageCode, ThemePreference, UserPreferences } from '@/types/seeforme';

const PREFS_KEY = 'seeforme_user_preferences';

const DEFAULT_PREFS: UserPreferences = {
  preferred_language: 'en',
  preferred_voice: 'default',
  speaking_speed: 1.0,
  text_scale: 1.0,
  haptic_feedback: true,
  voice_first_navigation: true,
  high_contrast: false,
  reduced_motion: false,
  theme: 'dark',
  save_history: true,
};

interface PreferencesState extends UserPreferences {
  isLoaded: boolean;
  hydrate: () => Promise<void>;
  updatePreference: (patch: Partial<UserPreferences>, syncRemote?: boolean) => Promise<void>;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  setTheme: (theme: ThemePreference) => Promise<void>;
  syncFromServer: () => Promise<void>;
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  ...DEFAULT_PREFS,
  isLoaded: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserPreferences>;
        set({ ...DEFAULT_PREFS, ...parsed, isLoaded: true });
        return;
      }
    } catch {
      // Ignore corrupt cache and use defaults
    }
    set({ isLoaded: true });
  },

  updatePreference: async (patch, syncRemote = true) => {
    const next: UserPreferences = {
      preferred_language: patch.preferred_language ?? get().preferred_language,
      preferred_voice: patch.preferred_voice ?? get().preferred_voice,
      speaking_speed: patch.speaking_speed ?? get().speaking_speed,
      text_scale: patch.text_scale ?? get().text_scale,
      haptic_feedback: patch.haptic_feedback ?? get().haptic_feedback,
      voice_first_navigation: patch.voice_first_navigation ?? get().voice_first_navigation,
      high_contrast: patch.high_contrast ?? get().high_contrast,
      reduced_motion: patch.reduced_motion ?? get().reduced_motion,
      theme: patch.theme ?? get().theme,
      save_history: patch.save_history ?? get().save_history,
    };
    set(next);
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next));

    if (syncRemote) {
      try {
        await apiClient.updatePreferences(patch);
      } catch {
        // Silently defer sync if offline or guest
      }
    }
  },

  setLanguage: async (lang) => {
    await get().updatePreference({ preferred_language: lang });
  },

  setTheme: async (theme) => {
    await get().updatePreference({ theme });
  },

  syncFromServer: async () => {
    try {
      const remote = await apiClient.getPreferences();
      set({ ...DEFAULT_PREFS, ...remote, isLoaded: true });
      await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(remote));
    } catch {
      // Keep local preferences when offline
    }
  },
}));
