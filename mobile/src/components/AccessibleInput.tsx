import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

import { useThemePalette } from '@/hooks/useThemePalette';
import { Radius, scaleFont, Spacing, TOUCH_TARGET_MIN } from '@/theme/tokens';

interface AccessibleInputProps extends TextInputProps {
  label: string;
  error?: string;
  helperText?: string;
}

export function AccessibleInput({
  label,
  error,
  helperText,
  style,
  ...rest
}: AccessibleInputProps) {
  const { palette, textScale } = useThemePalette();
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? palette.error
    : focused
      ? palette.focusRing
      : palette.border;

  return (
    <View style={styles.container}>
      <Text
        style={[
          styles.label,
          { color: palette.textPrimary, fontSize: scaleFont(14, textScale) },
        ]}
        maxFontSizeMultiplier={1.8}
      >
        {label}
      </Text>
      <TextInput
        accessible
        accessibilityLabel={error ? `${label}. Error: ${error}` : label}
        placeholderTextColor={palette.textSecondary}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[
          styles.input,
          {
            backgroundColor: palette.backgroundSecondary,
            color: palette.textPrimary,
            borderColor,
            fontSize: scaleFont(16, textScale),
          },
          style,
        ]}
        maxFontSizeMultiplier={1.8}
        {...rest}
      />
      {error ? (
        <Text
          accessibilityRole="alert"
          style={[
            styles.errorText,
            { color: palette.error, fontSize: scaleFont(13, textScale) },
          ]}
        >
          {error}
        </Text>
      ) : helperText ? (
        <Text
          style={[
            styles.helperText,
            { color: palette.textSecondary, fontSize: scaleFont(12, textScale) },
          ]}
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },
  label: {
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1.5,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
  },
  errorText: {
    marginTop: 6,
    fontWeight: '600',
  },
  helperText: {
    marginTop: 6,
  },
});
