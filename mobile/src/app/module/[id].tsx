import { Ionicons } from '@expo/vector-icons';
import { CameraView } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccessibleButton } from '@/components/AccessibleButton';
import { StatusBanner } from '@/components/StatusBanner';
import { useThemePalette } from '@/hooks/useThemePalette';
import { useVisualAssistant } from '@/hooks/useVisualAssistant';
import { getLanguagePack } from '@/i18n/strings';
import { speechService } from '@/services/speechService';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { Radius, scaleFont, Spacing, TOUCH_TARGET_MIN } from '@/theme/tokens';
import { FeatureMode } from '@/types/seeforme';

const VALID_MODES: FeatureMode[] = [
  'worldlens',
  'readanything',
  'smartshop',
  'currencysense',
  'safepath',
  'medassist',
  'general',
];

export default function ModuleSessionScreen() {
  const params = useLocalSearchParams<{ id?: string; prompt?: string }>();
  const feature: FeatureMode = VALID_MODES.includes(params.id as FeatureMode)
    ? (params.id as FeatureMode)
    : 'worldlens';

  const { palette, textScale } = useThemePalette();
  const prefs = usePreferencesStore();
  const pack = getLanguagePack(prefs.preferred_language);
  const meta = pack.modules[feature];

  const cameraRef = useRef<CameraView | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [question, setQuestion] = useState(params.prompt ?? '');
  const [chunkIndex, setChunkIndex] = useState(0);

  const {
    state,
    lastResponse,
    errorMessage,
    isRecording,
    cameraPermission,
    requestCameraPermission,
    captureFromCamera,
    askFollowUpOrCommand,
    toggleVoiceRecording,
    stopSpeaking,
    startNewSession,
  } = useVisualAssistant(cameraRef);

  useEffect(() => {
    startNewSession(feature);
    speechService.announceScreenReader(`${meta.title}. ${meta.shortDesc}`);
  }, [feature, meta.shortDesc, meta.title, startNewSession]);

  const handleCapture = async () => {
    await captureFromCamera(feature, question.trim() || meta.defaultPrompt);
  };

  const handleAsk = async () => {
    const trimmed = question.trim();
    if (!trimmed) return;
    setQuestion('');
    await askFollowUpOrCommand(trimmed, feature);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.backgroundPrimary }]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={24} color={palette.textPrimary} />
          </Pressable>
          <View style={styles.titleWrap}>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: palette.textPrimary, fontSize: scaleFont(22, textScale) }]}
            >
              {meta.title}
            </Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary, fontSize: scaleFont(13, textScale) }]}>
              {pack.assistantStates[state]}
            </Text>
          </View>
        </View>

        {meta.disclaimer ? <StatusBanner type="warning" message={meta.disclaimer} /> : null}
        {state === 'error' && errorMessage ? <StatusBanner type="error" message={errorMessage} /> : null}
        {state === 'offline' ? (
          <StatusBanner type="warning" message={errorMessage ?? pack.home.offlineNotice} />
        ) : null}

        {/* Camera Area */}
        {cameraPermission?.granted ? (
          <View style={[styles.cameraBox, { borderColor: palette.border }]}>
            <CameraView
              ref={cameraRef}
              style={styles.camera}
              facing="back"
              enableTorch={torchOn}
              accessible
              accessibilityLabel={`${meta.title} camera viewfinder`}
            />
            <View style={styles.camActions}>
              <AccessibleButton
                title={torchOn ? 'Flash On' : 'Flash Off'}
                variant="secondary"
                icon={torchOn ? 'flashlight' : 'flashlight-outline'}
                onPress={() => setTorchOn((v) => !v)}
                style={styles.flexBtn}
              />
              <AccessibleButton
                title={state === 'processing' ? 'Analyzing…' : 'Capture & Analyze'}
                icon="camera"
                loading={state === 'processing' || state === 'capturing'}
                onPress={handleCapture}
                style={styles.flexBtn}
              />
            </View>
          </View>
        ) : (
          <View style={[styles.permBox, { backgroundColor: palette.backgroundSecondary, borderColor: palette.border }]}>
            <Text style={[styles.permText, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
              Camera access is needed to inspect photos in {meta.title}.
            </Text>
            <AccessibleButton
              title="Enable Camera"
              icon="camera"
              onPress={requestCameraPermission}
            />
          </View>
        )}

        {/* Voice & Follow-up Input */}
        <View style={styles.voiceRow}>
          <AccessibleButton
            title={isRecording ? 'Stop Voice Question' : 'Ask with Voice'}
            variant={isRecording ? 'danger' : 'secondary'}
            icon={isRecording ? 'stop-circle' : 'mic'}
            onPress={() => toggleVoiceRecording(feature)}
            style={styles.flexBtn}
          />
          {state === 'speaking' ? (
            <AccessibleButton
              title={pack.home.stopSpeaking}
              variant="danger"
              icon="volume-mute"
              onPress={stopSpeaking}
              style={styles.flexBtn}
            />
          ) : null}
        </View>

        <View style={styles.inputRow}>
          <TextInput
            accessible
            accessibilityLabel={`Question for ${meta.title}`}
            placeholder={meta.defaultPrompt}
            placeholderTextColor={palette.textSecondary}
            value={question}
            onChangeText={setQuestion}
            onSubmitEditing={handleAsk}
            style={[
              styles.input,
              {
                backgroundColor: palette.backgroundSecondary,
                color: palette.textPrimary,
                borderColor: palette.border,
                fontSize: scaleFont(15, textScale),
              },
            ]}
          />
          <AccessibleButton title="Ask" icon="send" onPress={handleAsk} />
        </View>

        {/* Structured Result */}
        {lastResponse ? (
          <View
            accessible
            accessibilityLiveRegion="polite"
            style={[styles.resultCard, { backgroundColor: palette.backgroundSecondary, borderColor: palette.accent }]}
          >
            <Text style={[styles.resultMeta, { color: palette.accent, fontSize: scaleFont(12, textScale) }]}>
              Confidence {Math.round(lastResponse.confidence * 100)}%
              {lastResponse.provider_info?.is_simulated ? ' • Dev Mode' : ''}
            </Text>
            <Text style={[styles.resultText, { color: palette.textPrimary, fontSize: scaleFont(16, textScale) }]}>
              {lastResponse.response_text}
            </Text>

            {lastResponse.extracted_text ? (
              <View style={[styles.subBlock, { backgroundColor: palette.backgroundElevated }]}>
                <Text style={[styles.subTitle, { color: palette.accent, fontSize: scaleFont(13, textScale) }]}>
                  Extracted Text
                </Text>
                <Text style={[styles.subBody, { color: palette.textPrimary, fontSize: scaleFont(14, textScale) }]}>
                  {lastResponse.extracted_text}
                </Text>
                {lastResponse.text_chunks && lastResponse.text_chunks.length > 1 ? (
                  <View style={{ marginTop: 8, gap: 6 }}>
                    <Text style={[styles.subBody, { color: palette.textSecondary, fontSize: scaleFont(12, textScale) }]}>
                      Chunk {chunkIndex + 1} of {lastResponse.text_chunks.length}
                    </Text>
                    <AccessibleButton
                      title="Read Next Section Aloud"
                      variant="secondary"
                      icon="volume-high"
                      onPress={() => {
                        const chunks = lastResponse.text_chunks ?? [];
                        const nextIdx = (chunkIndex + 1) % chunks.length;
                        setChunkIndex(nextIdx);
                        speechService.speak({
                          text: chunks[nextIdx],
                          language: prefs.preferred_language,
                          rate: prefs.speaking_speed,
                        });
                      }}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}

            {lastResponse.detected_objects.length > 0 ? (
              <View style={[styles.subBlock, { backgroundColor: palette.backgroundElevated }]}>
                <Text style={[styles.subTitle, { color: palette.accent, fontSize: scaleFont(13, textScale) }]}>
                  Visible Items
                </Text>
                {lastResponse.detected_objects.map((obj, i) => (
                  <Text
                    key={`${obj.label}-${i}`}
                    style={[styles.subBody, { color: palette.textPrimary, fontSize: scaleFont(14, textScale) }]}
                  >
                    • {obj.label}
                    {obj.position_hint ? ` (${obj.position_hint})` : ''} —{' '}
                    {Math.round(obj.confidence * 100)}%
                  </Text>
                ))}
              </View>
            ) : null}

            {lastResponse.warnings.map((w, idx) => (
              <StatusBanner key={`${idx}-${w}`} type="warning" message={w} />
            ))}

            {lastResponse.requires_human_assistance ? (
              <AccessibleButton
                title="Request Human Assistance"
                variant="secondary"
                icon="people"
                onPress={() => router.push('/human-connect')}
              />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl, gap: Spacing.md },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  backBtn: {
    minWidth: TOUCH_TARGET_MIN,
    minHeight: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: { flex: 1 },
  title: { fontWeight: '700' },
  subtitle: { marginTop: 2 },
  cameraBox: { borderRadius: Radius.lg, overflow: 'hidden', borderWidth: 1.5 },
  camera: { width: '100%', height: 260 },
  camActions: { flexDirection: 'row', gap: Spacing.sm, padding: Spacing.sm },
  flexBtn: { flex: 1 },
  permBox: {
    padding: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    gap: Spacing.md,
  },
  permText: { lineHeight: 22 },
  voiceRow: { flexDirection: 'row', gap: Spacing.sm },
  inputRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center' },
  input: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  resultCard: {
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  resultMeta: { fontWeight: '700', textTransform: 'uppercase' },
  resultText: { lineHeight: 24 },
  subBlock: { padding: Spacing.sm, borderRadius: Radius.sm, gap: 4 },
  subTitle: { fontWeight: '700' },
  subBody: { lineHeight: 20 },
});
