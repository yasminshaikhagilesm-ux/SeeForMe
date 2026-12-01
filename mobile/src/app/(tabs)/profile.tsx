import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccessibleButton } from '@/components/AccessibleButton';
import { useThemePalette } from '@/hooks/useThemePalette';
import { getLanguagePack } from '@/i18n/strings';
import { speechService } from '@/services/speechService';
import { useAuthStore } from '@/store/useAuthStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { Radius, scaleFont, Spacing } from '@/theme/tokens';

export default function ProfileScreen() {
  const { palette, textScale } = useThemePalette();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const prefs = usePreferencesStore();
  const pack = getLanguagePack(prefs.preferred_language);

  const handleLogout = async () => {
    await logout();
    speechService.announceScreenReader('Signed out.');
    router.replace('/auth');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.backgroundPrimary }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.textPrimary, fontSize: scaleFont(26, textScale) }]}
        >
          {pack.tabs.profile}
        </Text>

        {/* User Info Card */}
        <View style={[styles.card, { backgroundColor: palette.backgroundSecondary, borderColor: palette.border }]}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary, fontSize: scaleFont(18, textScale) }]}>
            {user?.full_name ?? 'Guest User'}
          </Text>
          <Text style={[styles.cardSub, { color: palette.textSecondary, fontSize: scaleFont(14, textScale) }]}>
            {user?.is_guest ? 'Guest / Demo Session' : user?.email}
          </Text>
          {user?.is_guest ? (
            <AccessibleButton
              title="Sign In or Create Account"
              variant="primary"
              icon="person-add"
              onPress={() => router.push('/auth')}
            />
          ) : null}
        </View>

        {/* Language & Voice */}
        <View style={[styles.card, { backgroundColor: palette.backgroundSecondary, borderColor: palette.border }]}>
          <Text style={[styles.sectionHeader, { color: palette.accent, fontSize: scaleFont(13, textScale) }]}>
            Language & Voice
          </Text>

          <View style={styles.btnRow}>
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

          <Text style={[styles.label, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
            Speaking Speed ({prefs.speaking_speed.toFixed(2)}x)
          </Text>
          <View style={styles.btnRow}>
            <AccessibleButton
              title="0.85x"
              variant={prefs.speaking_speed <= 0.9 ? 'primary' : 'secondary'}
              onPress={() => prefs.updatePreference({ speaking_speed: 0.85 })}
              style={styles.flexBtn}
            />
            <AccessibleButton
              title="1.0x"
              variant={prefs.speaking_speed > 0.9 && prefs.speaking_speed < 1.15 ? 'primary' : 'secondary'}
              onPress={() => prefs.updatePreference({ speaking_speed: 1.0 })}
              style={styles.flexBtn}
            />
            <AccessibleButton
              title="1.25x"
              variant={prefs.speaking_speed >= 1.15 ? 'primary' : 'secondary'}
              onPress={() => prefs.updatePreference({ speaking_speed: 1.25 })}
              style={styles.flexBtn}
            />
          </View>

          <AccessibleButton
            title="Test Spoken Voice"
            variant="secondary"
            icon="volume-high"
            onPress={() =>
              speechService.speak({
                text:
                  prefs.preferred_language === 'hi'
                    ? 'नमस्ते, यह सी-फॉर-मी की आवाज़ का परीक्षण है।'
                    : 'Hello, this is your SeeForMe voice preview at your selected speaking speed.',
                language: prefs.preferred_language,
                rate: prefs.speaking_speed,
              })
            }
          />
        </View>

        {/* Accessibility & Theme */}
        <View style={[styles.card, { backgroundColor: palette.backgroundSecondary, borderColor: palette.border }]}>
          <Text style={[styles.sectionHeader, { color: palette.accent, fontSize: scaleFont(13, textScale) }]}>
            Accessibility & Display
          </Text>

          <Text style={[styles.label, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
            Text Scale ({Math.round(prefs.text_scale * 100)}%)
          </Text>
          <View style={styles.btnRow}>
            <AccessibleButton
              title="100%"
              variant={prefs.text_scale < 1.1 ? 'primary' : 'secondary'}
              onPress={() => prefs.updatePreference({ text_scale: 1.0 })}
              style={styles.flexBtn}
            />
            <AccessibleButton
              title="125%"
              variant={prefs.text_scale >= 1.1 && prefs.text_scale < 1.35 ? 'primary' : 'secondary'}
              onPress={() => prefs.updatePreference({ text_scale: 1.25 })}
              style={styles.flexBtn}
            />
            <AccessibleButton
              title="145%"
              variant={prefs.text_scale >= 1.35 ? 'primary' : 'secondary'}
              onPress={() => prefs.updatePreference({ text_scale: 1.45 })}
              style={styles.flexBtn}
            />
          </View>

          <Text style={[styles.label, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
            Theme
          </Text>
          <View style={styles.btnRow}>
            {(['dark', 'light', 'system'] as const).map((themeVal) => (
              <AccessibleButton
                key={themeVal}
                title={themeVal.charAt(0).toUpperCase() + themeVal.slice(1)}
                variant={prefs.theme === themeVal ? 'primary' : 'secondary'}
                onPress={() => prefs.setTheme(themeVal)}
                style={styles.flexBtn}
              />
            ))}
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
              High Contrast Mode
            </Text>
            <Switch
              accessibilityLabel="High contrast mode"
              value={prefs.high_contrast}
              onValueChange={(val) => prefs.updatePreference({ high_contrast: val })}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
              Reduced Motion
            </Text>
            <Switch
              accessibilityLabel="Reduced motion"
              value={prefs.reduced_motion}
              onValueChange={(val) => prefs.updatePreference({ reduced_motion: val })}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
              Haptic Feedback
            </Text>
            <Switch
              accessibilityLabel="Haptic feedback"
              value={prefs.haptic_feedback}
              onValueChange={(val) => prefs.updatePreference({ haptic_feedback: val })}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
              Voice-First Navigation
            </Text>
            <Switch
              accessibilityLabel="Voice-first navigation"
              value={prefs.voice_first_navigation}
              onValueChange={(val) => prefs.updatePreference({ voice_first_navigation: val })}
            />
          </View>
        </View>

        {/* Privacy & Trusted Contacts */}
        <View style={[styles.card, { backgroundColor: palette.backgroundSecondary, borderColor: palette.border }]}>
          <Text style={[styles.sectionHeader, { color: palette.accent, fontSize: scaleFont(13, textScale) }]}>
            Privacy & Trusted Contacts
          </Text>

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
              Save Assistance History
            </Text>
            <Switch
              accessibilityLabel="Save assistance history"
              value={prefs.save_history}
              onValueChange={(val) => prefs.updatePreference({ save_history: val })}
            />
          </View>

          <AccessibleButton
            title="Manage Trusted Contacts (Human Connect)"
            variant="secondary"
            icon="people"
            onPress={() => router.push('/human-connect')}
          />

          <AccessibleButton
            title="Review Onboarding & Permissions"
            variant="ghost"
            icon="shield-checkmark"
            onPress={() => router.push('/onboarding')}
          />
        </View>

        <AccessibleButton
          title="Sign Out"
          variant="danger"
          icon="log-out"
          onPress={handleLogout}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl, gap: Spacing.md },
  title: { fontWeight: '700' },
  card: {
    borderRadius: Radius.md,
    borderWidth: 1.5,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  cardTitle: { fontWeight: '700' },
  cardSub: { marginBottom: 4 },
  sectionHeader: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  label: { fontWeight: '600', marginTop: 4 },
  btnRow: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
  flexBtn: { flexGrow: 1 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  switchLabel: { fontWeight: '500', flex: 1, paddingRight: Spacing.sm },
});
