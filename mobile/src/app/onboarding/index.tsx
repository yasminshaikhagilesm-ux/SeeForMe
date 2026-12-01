import { Ionicons } from '@expo/vector-icons';
import { AudioModule } from 'expo-audio';
import { useCameraPermissions } from 'expo-camera';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccessibleButton } from '@/components/AccessibleButton';
import { StatusBanner } from '@/components/StatusBanner';
import { useThemePalette } from '@/hooks/useThemePalette';
import { speechService } from '@/services/speechService';
import { useAuthStore } from '@/store/useAuthStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { Radius, scaleFont, Spacing } from '@/theme/tokens';

const TOTAL_STEPS = 4;

export default function OnboardingScreen() {
  const { palette, textScale } = useThemePalette();
  const [step, setStep] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const prefs = usePreferencesStore();
  const completeOnboarding = useAuthStore((s) => s.completeOnboarding);
  const startGuestMode = useAuthStore((s) => s.startGuestMode);
  const [cameraPerm, requestCameraPerm] = useCameraPermissions();

  useEffect(() => {
    const titles = [
      'Welcome to SeeForMe. Your eyes, when you need them most.',
      'How SeeForMe helps: reading text, recognizing objects, describing surroundings, and voice conversations.',
      'Configure your accessibility preferences including language, speaking speed, text size, and haptics.',
      'Review permissions. We only ask for camera, microphone, and notifications when needed.',
    ];
    speechService.announceScreenReader(titles[step]);
  }, [step]);

  const finishOnboarding = async (goToAuth: boolean) => {
    await completeOnboarding();
    if (!goToAuth) {
      await startGuestMode(prefs.preferred_language);
      router.replace('/(tabs)');
    } else {
      router.replace('/auth');
    }
  };

  const handleRequestCamera = async () => {
    const res = await requestCameraPerm();
    setStatusMessage(
      res.granted
        ? 'Camera permission granted.'
        : 'Camera permission was not granted. You can enable it later in device settings.'
    );
  };

  const handleRequestMicrophone = async () => {
    try {
      const res = await AudioModule.requestRecordingPermissionsAsync();
      setStatusMessage(
        res.granted
          ? 'Microphone permission granted.'
          : 'Microphone permission was not granted. Voice questions will fall back to text input.'
      );
    } catch {
      setStatusMessage('Unable to request microphone permission on this device.');
    }
  };

  const handleRequestNotifications = async () => {
    try {
      const res = await Notifications.requestPermissionsAsync();
      setStatusMessage(
        res.status === 'granted'
          ? 'Notification permission granted.'
          : 'Notifications remain disabled. You can still use all visual assistance features.'
      );
    } catch {
      setStatusMessage('Notifications permission skipped.');
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.backgroundPrimary }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text
          accessible
          accessibilityRole="header"
          style={[
            styles.stepBadge,
            { color: palette.accent, fontSize: scaleFont(13, textScale) },
          ]}
        >
          Step {step + 1} of {TOTAL_STEPS}
        </Text>

        {step === 0 && (
          <View style={styles.section}>
            <View style={[styles.heroIcon, { backgroundColor: palette.backgroundSecondary }]}>
              <Ionicons name="eye" size={56} color={palette.accent} />
            </View>
            <Text
              accessibilityRole="header"
              style={[
                styles.title,
                { color: palette.textPrimary, fontSize: scaleFont(30, textScale) },
              ]}
            >
              Welcome to SeeForMe
            </Text>
            <Text
              style={[
                styles.subtitle,
                { color: palette.accent, fontSize: scaleFont(18, textScale) },
              ]}
            >
              Your eyes, when you need them most.
            </Text>
            <Text
              style={[
                styles.body,
                { color: palette.textSecondary, fontSize: scaleFont(16, textScale) },
              ]}
            >
              SeeForMe is a voice-first AI companion designed for blind and visually impaired people.
              Point your camera, ask a question naturally, and hear clear descriptions of the world
              around you.
            </Text>
            <AccessibleButton
              title="Listen to Introduction"
              variant="secondary"
              icon="volume-high"
              onPress={() =>
                speechService.speak({
                  text: 'Welcome to SeeForMe. Your eyes, when you need them most. Point your camera, ask a question with your voice, and hear clear descriptions of your surroundings.',
                  language: prefs.preferred_language,
                  rate: prefs.speaking_speed,
                })
              }
            />
          </View>
        )}

        {step === 1 && (
          <View style={styles.section}>
            <Text
              accessibilityRole="header"
              style={[
                styles.title,
                { color: palette.textPrimary, fontSize: scaleFont(26, textScale) },
              ]}
            >
              How SeeForMe Helps
            </Text>
            {[
              {
                icon: 'document-text' as const,
                title: 'Reading Assistance',
                desc: 'Read documents, menus, signs, and medicine labels aloud with ReadAnything and MedAssist.',
              },
              {
                icon: 'cube' as const,
                title: 'Object & Product Recognition',
                desc: 'Identify everyday objects, groceries, expiry dates, and Indian currency notes.',
              },
              {
                icon: 'compass' as const,
                title: 'Scene Understanding',
                desc: 'Hear cautious descriptions of rooms, doors, furniture, and nearby obstacles.',
              },
              {
                icon: 'chatbubbles' as const,
                title: 'Voice Conversations & Human Connect',
                desc: 'Ask follow-up questions about the same photo or reach a trusted contact anytime.',
              },
            ].map((item) => (
              <View
                key={item.title}
                accessible
                style={[
                  styles.featureRow,
                  {
                    backgroundColor: palette.backgroundSecondary,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Ionicons name={item.icon} size={26} color={palette.accent} style={styles.rowIcon} />
                <View style={styles.rowContent}>
                  <Text
                    style={[
                      styles.rowTitle,
                      { color: palette.textPrimary, fontSize: scaleFont(16, textScale) },
                    ]}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={[
                      styles.rowDesc,
                      { color: palette.textSecondary, fontSize: scaleFont(14, textScale) },
                    ]}
                  >
                    {item.desc}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {step === 2 && (
          <View style={styles.section}>
            <Text
              accessibilityRole="header"
              style={[
                styles.title,
                { color: palette.textPrimary, fontSize: scaleFont(26, textScale) },
              ]}
            >
              Accessibility Preferences
            </Text>
            <Text
              style={[
                styles.body,
                { color: palette.textSecondary, fontSize: scaleFont(15, textScale) },
              ]}
            >
              Tailor voice, text scale, and tactile feedback. You can adjust these anytime in Profile.
            </Text>

            <View style={styles.prefGroup}>
              <Text style={[styles.prefLabel, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
                Preferred Language
              </Text>
              <View style={styles.inlineRow}>
                <AccessibleButton
                  title="English"
                  variant={prefs.preferred_language === 'en' ? 'primary' : 'secondary'}
                  onPress={() => prefs.setLanguage('en')}
                  style={styles.flexBtn}
                />
                <AccessibleButton
                  title="हिन्दी (Hindi)"
                  variant={prefs.preferred_language === 'hi' ? 'primary' : 'secondary'}
                  onPress={() => prefs.setLanguage('hi')}
                  style={styles.flexBtn}
                />
              </View>
            </View>

            <View style={styles.prefGroup}>
              <Text style={[styles.prefLabel, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
                Speaking Speed: {prefs.speaking_speed.toFixed(2)}x
              </Text>
              <View style={styles.inlineRow}>
                <AccessibleButton
                  title="Slower (0.85x)"
                  variant={prefs.speaking_speed <= 0.9 ? 'primary' : 'secondary'}
                  onPress={() => prefs.updatePreference({ speaking_speed: 0.85 }, false)}
                  style={styles.flexBtn}
                />
                <AccessibleButton
                  title="Normal (1.0x)"
                  variant={prefs.speaking_speed > 0.9 && prefs.speaking_speed < 1.15 ? 'primary' : 'secondary'}
                  onPress={() => prefs.updatePreference({ speaking_speed: 1.0 }, false)}
                  style={styles.flexBtn}
                />
                <AccessibleButton
                  title="Faster (1.25x)"
                  variant={prefs.speaking_speed >= 1.15 ? 'primary' : 'secondary'}
                  onPress={() => prefs.updatePreference({ speaking_speed: 1.25 }, false)}
                  style={styles.flexBtn}
                />
              </View>
            </View>

            <View style={styles.prefGroup}>
              <Text style={[styles.prefLabel, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
                Text Size: {Math.round(prefs.text_scale * 100)}%
              </Text>
              <View style={styles.inlineRow}>
                <AccessibleButton
                  title="Standard"
                  variant={prefs.text_scale < 1.1 ? 'primary' : 'secondary'}
                  onPress={() => prefs.updatePreference({ text_scale: 1.0 }, false)}
                  style={styles.flexBtn}
                />
                <AccessibleButton
                  title="Large (125%)"
                  variant={prefs.text_scale >= 1.1 && prefs.text_scale < 1.35 ? 'primary' : 'secondary'}
                  onPress={() => prefs.updatePreference({ text_scale: 1.25 }, false)}
                  style={styles.flexBtn}
                />
                <AccessibleButton
                  title="XL (145%)"
                  variant={prefs.text_scale >= 1.35 ? 'primary' : 'secondary'}
                  onPress={() => prefs.updatePreference({ text_scale: 1.45 }, false)}
                  style={styles.flexBtn}
                />
              </View>
            </View>

            <View style={[styles.switchRow, { borderColor: palette.border }]}>
              <Text style={[styles.switchText, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
                Haptic Feedback
              </Text>
              <Switch
                accessibilityLabel="Haptic feedback"
                value={prefs.haptic_feedback}
                onValueChange={(val) => prefs.updatePreference({ haptic_feedback: val }, false)}
              />
            </View>

            <View style={[styles.switchRow, { borderColor: palette.border }]}>
              <Text style={[styles.switchText, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
                Voice-First Navigation
              </Text>
              <Switch
                accessibilityLabel="Voice-first navigation"
                value={prefs.voice_first_navigation}
                onValueChange={(val) => prefs.updatePreference({ voice_first_navigation: val }, false)}
              />
            </View>
          </View>
        )}

        {step === 3 && (
          <View style={styles.section}>
            <Text
              accessibilityRole="header"
              style={[
                styles.title,
                { color: palette.textPrimary, fontSize: scaleFont(26, textScale) },
              ]}
            >
              Contextual Permissions
            </Text>
            <Text
              style={[
                styles.body,
                { color: palette.textSecondary, fontSize: scaleFont(15, textScale) },
              ]}
            >
              SeeForMe respects your privacy. Location is never requested here—it is only asked if
              you choose to share it during a Human Connect request.
            </Text>

            {statusMessage ? <StatusBanner type="info" message={statusMessage} /> : null}

            <View style={[styles.permCard, { backgroundColor: palette.backgroundSecondary, borderColor: palette.border }]}>
              <Text style={[styles.rowTitle, { color: palette.textPrimary, fontSize: scaleFont(16, textScale) }]}>
                Camera {cameraPerm?.granted ? '(Granted)' : ''}
              </Text>
              <Text style={[styles.rowDesc, { color: palette.textSecondary, fontSize: scaleFont(14, textScale) }]}>
                Needed only when you take a photo to describe surroundings, read text, or check notes.
              </Text>
              <AccessibleButton
                title={cameraPerm?.granted ? 'Camera Granted' : 'Allow Camera'}
                variant="secondary"
                icon="camera"
                onPress={handleRequestCamera}
                style={styles.permBtn}
              />
            </View>

            <View style={[styles.permCard, { backgroundColor: palette.backgroundSecondary, borderColor: palette.border }]}>
              <Text style={[styles.rowTitle, { color: palette.textPrimary, fontSize: scaleFont(16, textScale) }]}>
                Microphone
              </Text>
              <Text style={[styles.rowDesc, { color: palette.textSecondary, fontSize: scaleFont(14, textScale) }]}>
                Needed only while you speak a question or voice command.
              </Text>
              <AccessibleButton
                title="Allow Microphone"
                variant="secondary"
                icon="mic"
                onPress={handleRequestMicrophone}
                style={styles.permBtn}
              />
            </View>

            <View style={[styles.permCard, { backgroundColor: palette.backgroundSecondary, borderColor: palette.border }]}>
              <Text style={[styles.rowTitle, { color: palette.textPrimary, fontSize: scaleFont(16, textScale) }]}>
                Notifications (Optional)
              </Text>
              <Text style={[styles.rowDesc, { color: palette.textSecondary, fontSize: scaleFont(14, textScale) }]}>
                Used to alert you when a trusted contact responds to a Human Connect request.
              </Text>
              <AccessibleButton
                title="Allow Notifications"
                variant="secondary"
                icon="notifications"
                onPress={handleRequestNotifications}
                style={styles.permBtn}
              />
            </View>
          </View>
        )}

        <View style={styles.footer}>
          {step > 0 ? (
            <AccessibleButton
              title="Back"
              variant="ghost"
              onPress={() => setStep((s) => Math.max(0, s - 1))}
              style={styles.navBtn}
            />
          ) : null}

          {step < TOTAL_STEPS - 1 ? (
            <AccessibleButton
              title="Continue"
              onPress={() => setStep((s) => s + 1)}
              style={styles.navBtn}
            />
          ) : (
            <View style={styles.finalActions}>
              <AccessibleButton
                title="Try Demo Mode Immediately"
                onPress={() => finishOnboarding(false)}
              />
              <AccessibleButton
                title="Sign In or Create Account"
                variant="secondary"
                onPress={() => finishOnboarding(true)}
              />
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  stepBadge: { fontWeight: '700', letterSpacing: 0.6, marginBottom: Spacing.md, textTransform: 'uppercase' },
  section: { gap: Spacing.md },
  heroIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  title: { fontWeight: '700', lineHeight: 34 },
  subtitle: { fontWeight: '600' },
  body: { lineHeight: 24 },
  featureRow: {
    flexDirection: 'row',
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    alignItems: 'flex-start',
  },
  rowIcon: { marginRight: Spacing.md, marginTop: 2 },
  rowContent: { flex: 1 },
  rowTitle: { fontWeight: '700', marginBottom: 4 },
  rowDesc: { lineHeight: 20 },
  prefGroup: { gap: Spacing.sm, marginTop: Spacing.xs },
  prefLabel: { fontWeight: '600' },
  inlineRow: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
  flexBtn: { flexGrow: 1 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  switchText: { fontWeight: '600' },
  permCard: {
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    gap: Spacing.sm,
  },
  permBtn: { marginTop: 4 },
  footer: { marginTop: Spacing.xl, gap: Spacing.sm },
  navBtn: { width: '100%' },
  finalActions: { gap: Spacing.sm },
});
