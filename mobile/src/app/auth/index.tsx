import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { AccessibleButton } from '@/components/AccessibleButton';
import { AccessibleInput } from '@/components/AccessibleInput';
import { StatusBanner } from '@/components/StatusBanner';
import { useThemePalette } from '@/hooks/useThemePalette';
import { apiClient, ApiError } from '@/services/apiClient';
import { speechService } from '@/services/speechService';
import { useAuthStore } from '@/store/useAuthStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { scaleFont, Spacing } from '@/theme/tokens';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

const authSchema = z.object({
  fullName: z.string().optional(),
  email: z.string().email('Enter a valid email address'),
  password: z.string().optional(),
  resetToken: z.string().optional(),
});

type AuthFormValues = z.infer<typeof authSchema>;

export default function AuthScreen() {
  const { palette, textScale } = useThemePalette();
  const [mode, setMode] = useState<AuthMode>('login');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const setSession = useAuthStore((s) => s.setSession);
  const startGuestMode = useAuthStore((s) => s.startGuestMode);
  const syncPrefs = usePreferencesStore((s) => s.syncFromServer);
  const lang = usePreferencesStore((s) => s.preferred_language);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<AuthFormValues>({
    resolver: zodResolver(authSchema),
    defaultValues: { fullName: '', email: '', password: '', resetToken: '' },
  });

  const onSubmit = async (values: AuthFormValues) => {
    setErrorMsg(null);
    setInfoMsg(null);

    if (mode === 'register' && (!values.fullName || values.fullName.trim().length < 2)) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if ((mode === 'login' || mode === 'register' || mode === 'reset') && (!values.password || values.password.length < 8)) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }
    if (mode === 'reset' && (!values.resetToken || values.resetToken.trim().length < 6)) {
      setErrorMsg('Please enter the reset token.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await apiClient.login({
          email: values.email,
          password: values.password ?? '',
          device_name: Platform.OS,
        });
        await setSession(res.access_token, res.user);
        await syncPrefs();
        speechService.announceScreenReader(`Signed in as ${res.user.full_name}`);
        router.replace('/(tabs)');
      } else if (mode === 'register') {
        const res = await apiClient.register({
          email: values.email,
          password: values.password ?? '',
          full_name: values.fullName?.trim() ?? 'User',
          device_name: Platform.OS,
        });
        await setSession(res.access_token, res.user);
        await syncPrefs();
        speechService.announceScreenReader(`Account created for ${res.user.full_name}`);
        router.replace('/(tabs)');
      } else if (mode === 'forgot') {
        const res = await apiClient.forgotPassword(values.email);
        if (res.dev_reset_token) {
          setValue('resetToken', res.dev_reset_token);
        }
        setInfoMsg(
          res.dev_reset_token
            ? `${res.message} Development reset token: ${res.dev_reset_token}`
            : res.message
        );
        setMode('reset');
      } else if (mode === 'reset') {
        const res = await apiClient.resetPassword({
          email: values.email,
          reset_token: values.resetToken?.trim() ?? '',
          new_password: values.password ?? '',
        });
        setInfoMsg(res.message);
        setMode('login');
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to complete authentication. Please try again.';
      setErrorMsg(msg);
      speechService.announceScreenReader(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = async () => {
    setBusy(true);
    try {
      await startGuestMode(lang);
      router.replace('/(tabs)');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.backgroundPrimary }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: palette.textPrimary, fontSize: scaleFont(28, textScale) }]}
          >
            {mode === 'login'
              ? 'Sign in to SeeForMe'
              : mode === 'register'
                ? 'Create your account'
                : mode === 'forgot'
                  ? 'Reset your password'
                  : 'Enter reset token'}
          </Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary, fontSize: scaleFont(15, textScale) }]}>
            Your preferences, history, and trusted contacts stay securely synchronized.
          </Text>

          {errorMsg ? <StatusBanner type="error" message={errorMsg} /> : null}
          {infoMsg ? <StatusBanner type="success" message={infoMsg} /> : null}

          <View style={styles.form}>
            {mode === 'register' ? (
              <Controller
                control={control}
                name="fullName"
                render={({ field: { onChange, value } }) => (
                  <AccessibleInput
                    label="Full Name"
                    value={value}
                    onChangeText={onChange}
                    placeholder="Asha Verma"
                    autoComplete="name"
                    error={errors.fullName?.message}
                  />
                )}
              />
            ) : null}

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, value } }) => (
                <AccessibleInput
                  label="Email Address"
                  value={value}
                  onChangeText={onChange}
                  placeholder="you@example.com"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  error={errors.email?.message}
                />
              )}
            />

            {mode === 'reset' ? (
              <Controller
                control={control}
                name="resetToken"
                render={({ field: { onChange, value } }) => (
                  <AccessibleInput
                    label="Reset Token"
                    value={value}
                    onChangeText={onChange}
                    placeholder="Paste reset token"
                    autoCapitalize="none"
                  />
                )}
              />
            ) : null}

            {mode !== 'forgot' ? (
              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, value } }) => (
                  <AccessibleInput
                    label={mode === 'reset' ? 'New Password' : 'Password'}
                    value={value}
                    onChangeText={onChange}
                    placeholder="At least 8 characters"
                    secureTextEntry
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    error={errors.password?.message}
                  />
                )}
              />
            ) : null}

            <AccessibleButton
              title={
                mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : mode === 'forgot'
                      ? 'Request Reset Token'
                      : 'Update Password'
              }
              loading={busy}
              onPress={handleSubmit(onSubmit)}
            />
          </View>

          <View style={styles.switchLinks}>
            {mode === 'login' ? (
              <>
                <AccessibleButton
                  title="Need an account? Sign Up"
                  variant="secondary"
                  onPress={() => {
                    setErrorMsg(null);
                    setMode('register');
                  }}
                />
                <AccessibleButton
                  title="Forgot Password?"
                  variant="ghost"
                  onPress={() => {
                    setErrorMsg(null);
                    setMode('forgot');
                  }}
                />
              </>
            ) : (
              <AccessibleButton
                title="Back to Sign In"
                variant="secondary"
                onPress={() => {
                  setErrorMsg(null);
                  setMode('login');
                }}
              />
            )}
          </View>

          <View style={[styles.guestBox, { borderColor: palette.border }]}>
            <Text style={[styles.guestLabel, { color: palette.textSecondary, fontSize: scaleFont(14, textScale) }]}>
              Want to explore first without creating an account?
            </Text>
            <AccessibleButton
              title="Continue in Guest / Demo Mode"
              variant="secondary"
              icon="sparkles"
              loading={busy}
              onPress={handleGuest}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  title: { fontWeight: '700', marginBottom: Spacing.xs },
  subtitle: { lineHeight: 22, marginBottom: Spacing.lg },
  form: { gap: Spacing.sm },
  switchLinks: { marginTop: Spacing.lg, gap: Spacing.sm },
  guestBox: {
    marginTop: Spacing.xl,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
    gap: Spacing.sm,
  },
  guestLabel: { lineHeight: 20 },
});
