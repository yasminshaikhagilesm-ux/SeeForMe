import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useThemePalette } from '@/hooks/useThemePalette';
import { scaleFont, Spacing } from '@/theme/tokens';
import { AssistantState } from '@/types/seeforme';

interface AssistantOrbProps {
  state: AssistantState;
  stateLabel: string;
  buttonTitle: string;
  accessibilityHint: string;
  onPress: () => void;
  onLongPress?: () => void;
}

const STATE_ICONS: Record<AssistantState, keyof typeof Ionicons.glyphMap> = {
  idle: 'camera',
  listening: 'mic',
  capturing: 'aperture',
  processing: 'sparkles',
  speaking: 'volume-high',
  waiting_followup: 'chatbubble-ellipses',
  error: 'alert-circle',
  offline: 'cloud-offline',
};

export function AssistantOrb({
  state,
  stateLabel,
  buttonTitle,
  accessibilityHint,
  onPress,
  onLongPress,
}: AssistantOrbProps) {
  const { palette, textScale, reducedMotion } = useThemePalette();
  const pulse = useSharedValue(1);

  useEffect(() => {
    const activePulse =
      !reducedMotion &&
      (state === 'listening' || state === 'processing' || state === 'speaking');
    if (activePulse) {
      pulse.value = withRepeat(
        withTiming(1.07, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      );
    } else {
      pulse.value = withTiming(1, { duration: 200 });
    }
  }, [state, reducedMotion, pulse]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const statusColor =
    state === 'error'
      ? palette.error
      : state === 'offline' || state === 'waiting_followup'
        ? palette.warning
        : state === 'speaking'
          ? palette.success
          : palette.accent;

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.outerRing,
          { borderColor: statusColor, backgroundColor: palette.backgroundSecondary },
          ringStyle,
        ]}
      >
        <Pressable
          testID="central-assistant-button"
          accessible
          accessibilityRole="button"
          accessibilityLabel={`${buttonTitle}. Current status: ${stateLabel}`}
          accessibilityHint={accessibilityHint}
          onPress={onPress}
          onLongPress={onLongPress}
          style={({ pressed }) => [
            styles.innerOrb,
            {
              backgroundColor: palette.accent,
              opacity: pressed ? 0.88 : 1,
            },
          ]}
        >
          <Ionicons
            name={STATE_ICONS[state]}
            size={48}
            color={palette.accentText}
          />
          <Text
            style={[
              styles.orbTitle,
              { color: palette.accentText, fontSize: scaleFont(16, textScale) },
            ]}
            maxFontSizeMultiplier={1.6}
          >
            {buttonTitle}
          </Text>
        </Pressable>
      </Animated.View>

      <View
        accessible
        accessibilityLiveRegion="polite"
        style={[
          styles.statusPill,
          {
            backgroundColor: palette.backgroundSecondary,
            borderColor: statusColor,
          },
        ]}
      >
        <Ionicons
          name={STATE_ICONS[state]}
          size={16}
          color={statusColor}
          style={styles.pillIcon}
        />
        <Text
          style={[
            styles.statusText,
            { color: palette.textPrimary, fontSize: scaleFont(14, textScale) },
          ]}
          maxFontSizeMultiplier={1.8}
        >
          {stateLabel}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Spacing.md,
  },
  outerRing: {
    width: 216,
    height: 216,
    borderRadius: 108,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  innerOrb: {
    width: 184,
    height: 184,
    borderRadius: 92,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
  orbTitle: {
    marginTop: Spacing.sm,
    fontWeight: '700',
    textAlign: 'center',
  },
  statusPill: {
    marginTop: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  pillIcon: {
    marginRight: Spacing.xs,
  },
  statusText: {
    fontWeight: '600',
  },
});
