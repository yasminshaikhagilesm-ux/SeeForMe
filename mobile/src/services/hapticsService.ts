import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

async function safeHaptic(fn: () => Promise<void>, enabled: boolean): Promise<void> {
  if (!enabled || Platform.OS === 'web') return;
  try {
    await fn();
  } catch {
    // Ignore on simulators or devices without haptic hardware
  }
}

export const hapticsService = {
  tap: (enabled: boolean) =>
    safeHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), enabled),
  listeningStart: (enabled: boolean) =>
    safeHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), enabled),
  capture: (enabled: boolean) =>
    safeHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), enabled),
  success: (enabled: boolean) =>
    safeHaptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), enabled),
  warning: (enabled: boolean) =>
    safeHaptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning), enabled),
  error: (enabled: boolean) =>
    safeHaptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error), enabled),
};
