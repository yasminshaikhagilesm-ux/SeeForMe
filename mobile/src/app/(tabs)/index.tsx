import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CameraView } from 'expo-camera';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccessibleButton } from '@/components/AccessibleButton';
import { AssistantOrb } from '@/components/AssistantOrb';
import { StatusBanner } from '@/components/StatusBanner';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useVisualAssistant } from '@/hooks/useVisualAssistant';
import { getGreetingForHour, getLanguagePack } from '@/i18n/strings';
import { apiClient } from '@/services/apiClient';
import { speechService } from '@/services/speechService';
import { useAuthStore } from '@/store/useAuthStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { Radius, scaleFont, Spacing, TOUCH_TARGET_MIN } from '@/theme/tokens';
import { FeatureMode } from '@/types/seeforme';

const QUICK_SHORTCUTS: Array<{
  id: FeatureMode;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}> = [
  { id: 'worldlens', icon: 'compass', label: 'WorldLens' },
  { id: 'readanything', icon: 'document-text', label: 'ReadAnything' },
  { id: 'currencysense', icon: 'cash', label: 'CurrencySense' },
  { id: 'medassist', icon: 'medkit', label: 'MedAssist' },
  { id: 'safepath', icon: 'walk', label: 'SafePath' },
  { id: 'smartshop', icon: 'cart', label: 'SmartShop' },
];

export default function HomeScreen() {
  const { palette, textScale } = useThemePalette();
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const prefs = usePreferencesStore();
  const pack = getLanguagePack(prefs.preferred_language);
  const queryClient = useQueryClient();

  const cameraRef = useRef<CameraView | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [questionText, setQuestionText] = useState('');

  const {
    state,
    activeFeature,
    lastResponse,
    turns,
    errorMessage,
    isRecording,
    cameraPermission,
    requestCameraPermission,
    captureFromCamera,
    askFollowUpOrCommand,
    toggleVoiceRecording,
    stopSpeaking,
  } = useVisualAssistant(cameraRef);

  const historyQuery = useQuery({
    queryKey: ['history'],
    queryFn: () => apiClient.getHistory(),
    enabled: Boolean(token),
  });

  const greeting = getGreetingForHour(new Date().getHours(), pack);
  const firstName = user?.full_name?.split(' ')[0] || 'Friend';

  const handleCentralAction = async () => {
    if (state === 'speaking') {
      await stopSpeaking();
      return;
    }

    if (!cameraActive) {
      if (!cameraPermission?.granted) {
        const perm = await requestCameraPermission();
        if (!perm.granted) {
          speechService.speak({
            text: 'Camera permission is denied. Please allow camera access in Settings or ask a text question below.',
            language: prefs.preferred_language,
            rate: prefs.speaking_speed,
          });
          return;
        }
      }
      setCameraActive(true);
      speechService.announceScreenReader(
        'Camera preview active. Tap the central button again to capture and describe what is in front of you.'
      );
      return;
    }

    await captureFromCamera(activeFeature, questionText.trim() || undefined);
    setQuestionText('');
    queryClient.invalidateQueries({ queryKey: ['history'] });
  };

  const handleSubmitTextQuestion = async () => {
    const trimmed = questionText.trim();
    if (!trimmed) return;
    setQuestionText('');
    await askFollowUpOrCommand(trimmed);
    queryClient.invalidateQueries({ queryKey: ['history'] });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.backgroundPrimary }]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Header: Personalized Greeting & Language Indicator */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text
              accessibilityRole="header"
              style={[
                styles.greeting,
                { color: palette.textPrimary, fontSize: scaleFont(24, textScale) },
              ]}
            >
              {greeting}, {firstName}
            </Text>
            <Text
              style={[
                styles.tagline,
                { color: palette.textSecondary, fontSize: scaleFont(13, textScale) },
              ]}
            >
              {pack.tagline}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Current language ${pack.label}. Tap to switch between English and Hindi.`}
            onPress={() => prefs.setLanguage(prefs.preferred_language === 'hi' ? 'en' : 'hi')}
            style={[
              styles.langPill,
              { backgroundColor: palette.backgroundSecondary, borderColor: palette.border },
            ]}
          >
            <Ionicons name="language" size={16} color={palette.accent} />
            <Text
              style={[
                styles.langText,
                { color: palette.textPrimary, fontSize: scaleFont(13, textScale) },
              ]}
            >
              {prefs.preferred_language.toUpperCase()}
            </Text>
          </Pressable>
        </View>

        {/* Live Offline / Error Banner */}
        {state === 'offline' ? (
          <StatusBanner type="warning" message={errorMessage ?? pack.home.offlineNotice} />
        ) : state === 'error' && errorMessage ? (
          <StatusBanner type="error" message={errorMessage} />
        ) : null}

        {/* Collapsible Accessible Camera Viewfinder */}
        {cameraActive ? (
          <View style={[styles.cameraCard, { borderColor: palette.border }]}>
            <CameraView
              ref={cameraRef}
              style={styles.cameraPreview}
              facing="back"
              enableTorch={torchOn}
              accessible
              accessibilityLabel="Live camera viewfinder for visual assistance"
            />
            <View style={styles.cameraControls}>
              <AccessibleButton
                title={torchOn ? 'Flash On' : 'Flash Off'}
                variant="secondary"
                icon={torchOn ? 'flashlight' : 'flashlight-outline'}
                onPress={() => setTorchOn((v) => !v)}
                style={styles.camCtrlBtn}
              />
              <AccessibleButton
                title="Close Camera"
                variant="ghost"
                icon="close"
                onPress={() => setCameraActive(false)}
                style={styles.camCtrlBtn}
              />
            </View>
          </View>
        ) : null}

        {/* Central Assistant Orb */}
        <AssistantOrb
          state={state}
          stateLabel={pack.assistantStates[state]}
          buttonTitle={
            state === 'speaking'
              ? pack.home.stopSpeaking
              : cameraActive
                ? pack.home.captureAndAsk
                : pack.home.mainButtonTitle
          }
          accessibilityHint={pack.home.mainButtonHint}
          onPress={handleCentralAction}
          onLongPress={() => toggleVoiceRecording(activeFeature)}
        />

        {/* Voice Interaction Controls (Push-to-talk + Ask/Follow-up Input) */}
        <View style={styles.voiceRow}>
          <AccessibleButton
            title={isRecording ? 'Stop & Send Voice' : pack.home.voiceTriggerButton}
            variant={isRecording ? 'danger' : 'secondary'}
            icon={isRecording ? 'stop-circle' : 'mic'}
            onPress={() => toggleVoiceRecording(activeFeature)}
            accessibilityHint="Records your spoken question and sends it to SeeForMe when stopped"
            style={styles.voiceBtn}
          />
          {state === 'speaking' ? (
            <AccessibleButton
              title={pack.home.stopSpeaking}
              variant="danger"
              icon="volume-mute"
              onPress={stopSpeaking}
              style={styles.voiceBtn}
            />
          ) : null}
        </View>

        <View style={styles.inputRow}>
          <TextInput
            accessible
            accessibilityLabel="Type a question or voice command such as Hey SeeForMe, what am I looking at"
            placeholder={pack.home.voiceAskPlaceholder}
            placeholderTextColor={palette.textSecondary}
            value={questionText}
            onChangeText={setQuestionText}
            onSubmitEditing={handleSubmitTextQuestion}
            returnKeyType="send"
            style={[
              styles.textInput,
              {
                backgroundColor: palette.backgroundSecondary,
                color: palette.textPrimary,
                borderColor: palette.border,
                fontSize: scaleFont(15, textScale),
              },
            ]}
          />
          <AccessibleButton
            title="Ask"
            icon="send"
            onPress={handleSubmitTextQuestion}
            accessibilityLabel="Send question to SeeForMe"
          />
        </View>

        {/* Latest AI Response & Follow-up Memory */}
        {lastResponse ? (
          <View
            accessible
            accessibilityLiveRegion="polite"
            style={[
              styles.responseCard,
              { backgroundColor: palette.backgroundSecondary, borderColor: palette.accent },
            ]}
          >
            <View style={styles.responseHeader}>
              <Text style={[styles.responseTag, { color: palette.accent, fontSize: scaleFont(12, textScale) }]}>
                {pack.modules[lastResponse.intent]?.title ?? 'SeeForMe'} • Confidence{' '}
                {Math.round(lastResponse.confidence * 100)}%
                {lastResponse.provider_info?.is_simulated ? ' • Dev Mode' : ''}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Replay response aloud"
                onPress={() =>
                  speechService.speak({
                    text: lastResponse.spoken_response || lastResponse.response_text,
                    language: prefs.preferred_language,
                    rate: prefs.speaking_speed,
                  })
                }
                style={styles.replayBtn}
              >
                <Ionicons name="volume-high" size={20} color={palette.accent} />
              </Pressable>
            </View>

            <Text
              style={[
                styles.responseText,
                { color: palette.textPrimary, fontSize: scaleFont(16, textScale) },
              ]}
            >
              {lastResponse.response_text}
            </Text>

            {lastResponse.warnings.map((w, idx) => (
              <StatusBanner key={`${idx}-${w}`} type="warning" message={w} />
            ))}

            {lastResponse.requires_human_assistance ? (
              <AccessibleButton
                title="Connect to Trusted Human"
                variant="secondary"
                icon="people"
                onPress={() => router.push('/human-connect')}
                style={styles.humanBtn}
              />
            ) : null}

            {lastResponse.suggested_follow_up.length > 0 ? (
              <View style={styles.followUpWrap}>
                <Text
                  style={[
                    styles.followUpLabel,
                    { color: palette.textSecondary, fontSize: scaleFont(12, textScale) },
                  ]}
                >
                  {pack.home.askFollowUp}:
                </Text>
                <View style={styles.chipRow}>
                  {lastResponse.suggested_follow_up.map((prompt) => (
                    <Pressable
                      key={prompt}
                      accessibilityRole="button"
                      accessibilityLabel={`Ask follow-up: ${prompt}`}
                      onPress={() => askFollowUpOrCommand(prompt)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: palette.backgroundElevated,
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: palette.textPrimary, fontSize: scaleFont(13, textScale) },
                        ]}
                      >
                        {prompt}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Active Conversation Turns */}
        {turns.length > 1 ? (
          <View style={styles.turnsSection}>
            <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: scaleFont(16, textScale) }]}>
              Session Context ({turns.length} messages)
            </Text>
            {turns.slice(-4).map((turn) => (
              <View
                key={turn.id}
                style={[
                  styles.turnRow,
                  {
                    backgroundColor: palette.backgroundSecondary,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Text style={[styles.turnRole, { color: palette.accent, fontSize: scaleFont(12, textScale) }]}>
                  {turn.role === 'user' ? 'You' : 'SeeForMe'}
                </Text>
                <Text style={[styles.turnText, { color: palette.textPrimary, fontSize: scaleFont(14, textScale) }]}>
                  {turn.text}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Quick-Access Feature Shortcuts */}
        <View style={styles.section}>
          <Text
            accessibilityRole="header"
            style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: scaleFont(18, textScale) }]}
          >
            {pack.home.quickShortcuts}
          </Text>
          <View style={styles.shortcutGrid}>
            {QUICK_SHORTCUTS.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${pack.modules[item.id].title}. ${pack.modules[item.id].shortDesc}`}
                onPress={() => router.push({ pathname: '/module/[id]', params: { id: item.id } })}
                style={[
                  styles.shortcutTile,
                  {
                    backgroundColor: palette.backgroundSecondary,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Ionicons name={item.icon} size={22} color={palette.accent} />
                <Text
                  style={[
                    styles.shortcutText,
                    { color: palette.textPrimary, fontSize: scaleFont(14, textScale) },
                  ]}
                >
                  {pack.modules[item.id].title}
                </Text>
              </Pressable>
            ))}
          </View>

          <AccessibleButton
            title={pack.humanConnectTitle}
            variant="secondary"
            icon="people"
            onPress={() => router.push('/human-connect')}
            accessibilityHint={pack.humanConnectDesc}
            style={styles.humanConnectBanner}
          />
        </View>

        {/* Recent Activity */}
        <View style={styles.section}>
          <Text
            accessibilityRole="header"
            style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: scaleFont(18, textScale) }]}
          >
            {pack.home.recentActivity}
          </Text>
          {historyQuery.data?.items?.length ? (
            historyQuery.data.items.slice(0, 3).map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}. ${item.ai_response}. Tap to hear aloud.`}
                onPress={() =>
                  speechService.speak({
                    text: item.ai_response,
                    language: prefs.preferred_language,
                    rate: prefs.speaking_speed,
                  })
                }
                style={[
                  styles.recentCard,
                  { backgroundColor: palette.backgroundSecondary, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.recentTitle, { color: palette.accent, fontSize: scaleFont(13, textScale) }]}>
                  {item.title}
                </Text>
                <Text
                  numberOfLines={2}
                  style={[styles.recentBody, { color: palette.textPrimary, fontSize: scaleFont(14, textScale) }]}
                >
                  {item.ai_response}
                </Text>
              </Pressable>
            ))
          ) : (
            <Text style={[styles.emptyRecent, { color: palette.textSecondary, fontSize: scaleFont(14, textScale) }]}>
              No recent assistance sessions yet. Tap the central button to begin.
            </Text>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  headerLeft: { flex: 1, paddingRight: Spacing.sm },
  greeting: { fontWeight: '700' },
  tagline: { marginTop: 2 },
  langPill: {
    minHeight: TOUCH_TARGET_MIN,
    minWidth: 64,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  langText: { fontWeight: '700' },
  cameraCard: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    borderWidth: 1.5,
    marginBottom: Spacing.md,
  },
  cameraPreview: {
    width: '100%',
    height: 240,
  },
  cameraControls: {
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.sm,
  },
  camCtrlBtn: { flex: 1 },
  voiceRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  voiceBtn: { flex: 1 },
  inputRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center', marginBottom: Spacing.md },
  textInput: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1.5,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  responseCard: {
    borderWidth: 1.5,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  responseHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  responseTag: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4, flex: 1 },
  replayBtn: { minWidth: TOUCH_TARGET_MIN, minHeight: TOUCH_TARGET_MIN, alignItems: 'center', justifyContent: 'center' },
  responseText: { lineHeight: 24 },
  humanBtn: { marginTop: Spacing.xs },
  followUpWrap: { marginTop: Spacing.xs, gap: Spacing.xs },
  followUpLabel: { fontWeight: '600' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: {
    minHeight: TOUCH_TARGET_MIN,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  chipText: { fontWeight: '500' },
  turnsSection: { marginBottom: Spacing.lg, gap: Spacing.xs },
  turnRow: { padding: Spacing.sm, borderRadius: Radius.sm, borderWidth: 1 },
  turnRole: { fontWeight: '700', marginBottom: 2 },
  turnText: { lineHeight: 20 },
  section: { marginTop: Spacing.md, gap: Spacing.sm },
  sectionTitle: { fontWeight: '700' },
  shortcutGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  shortcutTile: {
    width: '48%',
    minHeight: TOUCH_TARGET_MIN + 14,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  shortcutText: { fontWeight: '600', flexShrink: 1 },
  humanConnectBanner: { marginTop: Spacing.xs },
  recentCard: {
    borderWidth: 1.5,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 4,
  },
  recentTitle: { fontWeight: '700' },
  recentBody: { lineHeight: 20 },
  emptyRecent: { lineHeight: 20 },
});
