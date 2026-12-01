import * as Speech from 'expo-speech';
import { AccessibilityInfo } from 'react-native';

import { getLanguagePack } from '@/i18n/strings';

export interface SpeakOptions {
  text: string;
  language?: string;
  rate?: number;
  voice?: string;
  onStart?: () => void;
  onDone?: () => void;
  onError?: () => void;
}

export const speechService = {
  announceScreenReader(message: string): void {
    if (!message.trim()) return;
    try {
      AccessibilityInfo.announceForAccessibility(message);
    } catch {
      // No-op in environments without AccessibilityInfo bridge
    }
  },

  async stop(): Promise<void> {
    try {
      await Speech.stop();
    } catch {
      // Safe no-op
    }
  },

  async speak({
    text,
    language = 'en',
    rate = 1.0,
    voice,
    onStart,
    onDone,
    onError,
  }: SpeakOptions): Promise<void> {
    const cleaned = text.trim();
    if (!cleaned) {
      onDone?.();
      return;
    }

    await this.stop();
    const pack = getLanguagePack(language);

    Speech.speak(cleaned, {
      language: pack.speechLocale,
      rate: Math.min(2.0, Math.max(0.5, rate)),
      voice: voice && voice !== 'default' ? voice : undefined,
      onStart,
      onDone,
      onStopped: onDone,
      onError: () => {
        onError?.();
      },
    });
  },
};
