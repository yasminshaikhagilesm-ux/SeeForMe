import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';

import { useThemePalette } from '@/hooks/useThemePalette';
import { hapticsService } from '@/services/hapticsService';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { Radius, scaleFont, Spacing, TOUCH_TARGET_MIN } from '@/theme/tokens';

export interface AccessibleButtonProps {
  title: string;
  onPress: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function AccessibleButton({
  title,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  style,
  testID,
}: AccessibleButtonProps) {
  const { palette, textScale } = useThemePalette();
  const hapticEnabled = usePreferencesStore((s) => s.haptic_feedback);

  const bgColor =
    variant === 'primary'
      ? palette.accent
      : variant === 'danger'
        ? palette.error
        : variant === 'secondary'
          ? palette.backgroundSecondary
          : 'transparent';

  const textColor =
    variant === 'primary'
      ? palette.accentText
      : variant === 'danger'
        ? '#FFFFFF'
        : palette.textPrimary;

  const borderColor =
    variant === 'ghost' ? palette.border : variant === 'secondary' ? palette.border : bgColor;

  return (
    <Pressable
      testID={testID}
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={() => {
        hapticsService.tap(hapticEnabled);
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bgColor,
          borderColor,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : icon ? (
        <Ionicons name={icon} size={20} color={textColor} style={styles.icon} />
      ) : null}
      <Text
        style={[
          styles.label,
          { color: textColor, fontSize: scaleFont(16, textScale) },
        ]}
        maxFontSizeMultiplier={1.8}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_TARGET_MIN,
    minWidth: TOUCH_TARGET_MIN,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginRight: Spacing.sm,
  },
  label: {
    fontWeight: '600',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
});
