import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useThemePalette } from '@/hooks/useThemePalette';
import { hapticsService } from '@/services/hapticsService';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { Radius, scaleFont, Spacing, TOUCH_TARGET_MIN } from '@/theme/tokens';

interface ModuleCardProps {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  badge?: string;
}

export function ModuleCard({
  title,
  description,
  icon,
  onPress,
  badge,
}: ModuleCardProps) {
  const { palette, textScale } = useThemePalette();
  const hapticEnabled = usePreferencesStore((s) => s.haptic_feedback);

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={badge ? `${title}, ${badge}. ${description}` : `${title}. ${description}`}
      accessibilityHint={`Opens ${title} assistance mode`}
      onPress={() => {
        hapticsService.tap(hapticEnabled);
        onPress();
      }}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: palette.backgroundSecondary,
          borderColor: palette.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: palette.backgroundElevated }]}>
        <Ionicons name={icon} size={24} color={palette.accent} />
      </View>
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text
            style={[
              styles.title,
              { color: palette.textPrimary, fontSize: scaleFont(16, textScale) },
            ]}
            maxFontSizeMultiplier={1.8}
          >
            {title}
          </Text>
          {badge ? (
            <View style={[styles.badge, { borderColor: palette.accent }]}>
              <Text
                style={[
                  styles.badgeText,
                  { color: palette.accent, fontSize: scaleFont(11, textScale) },
                ]}
              >
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[
            styles.desc,
            { color: palette.textSecondary, fontSize: scaleFont(13, textScale) },
          ]}
          maxFontSizeMultiplier={1.8}
        >
          {description}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={palette.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: TOUCH_TARGET_MIN + 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md,
    borderWidth: 1.5,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  content: {
    flex: 1,
    paddingRight: Spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  title: {
    fontWeight: '700',
  },
  badge: {
    borderWidth: 1,
    borderRadius: Radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    fontWeight: '600',
  },
  desc: {
    lineHeight: 19,
  },
});
