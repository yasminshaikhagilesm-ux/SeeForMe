import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useThemePalette } from '@/hooks/useThemePalette';
import { Radius, scaleFont, Spacing } from '@/theme/tokens';

interface StatusBannerProps {
  type: 'info' | 'warning' | 'error' | 'success';
  message: string;
}

const ICONS = {
  info: 'information-circle',
  warning: 'warning',
  error: 'alert-circle',
  success: 'checkmark-circle',
} as const;

export function StatusBanner({ type, message }: StatusBannerProps) {
  const { palette, textScale } = useThemePalette();
  const color =
    type === 'error'
      ? palette.error
      : type === 'warning'
        ? palette.warning
        : type === 'success'
          ? palette.success
          : palette.accent;

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion={type === 'error' ? 'assertive' : 'polite'}
      style={[
        styles.banner,
        {
          backgroundColor: palette.backgroundSecondary,
          borderColor: color,
        },
      ]}
    >
      <Ionicons name={ICONS[type]} size={20} color={color} style={styles.icon} />
      <Text
        style={[
          styles.text,
          { color: palette.textPrimary, fontSize: scaleFont(14, textScale) },
        ]}
        maxFontSizeMultiplier={1.8}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1.5,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginVertical: Spacing.sm,
  },
  icon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  text: {
    flex: 1,
    lineHeight: 20,
    fontWeight: '500',
  },
});
