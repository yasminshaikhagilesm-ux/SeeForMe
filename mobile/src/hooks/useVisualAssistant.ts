import { AudioModule, RecordingPresets, useAudioRecorder } from 'expo-audio';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { RefObject, useCallback, useState } from 'react';

import { getLanguagePack } from '@/i18n/strings';
import { apiClient, ApiError } from '@/services/apiClient';
import { hapticsService } from '@/services/hapticsService';
import { speechService } from '@/services/speechService';
import { parseVoiceCommand } from '@/services/voiceCommandParser';
import { useAssistantStore } from '@/store/useAssistantStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { AIResponse, FeatureMode } from '@/types/seeforme';

export function useVisualAssistant(cameraRef?: RefObject<CameraView | null>) {
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [isRecording, setIsRecording] = useState(false);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const prefs = usePreferencesStore();
  const pack = getLanguagePack(prefs.preferred_language);

  const {
    state,
    activeFeature,
    sessionId,
    lastResponse,
    turns,
    errorMessage,
    setState,
    setActiveFeature,
    startNewSession,
    addTurn,
    setLastResponse,
  } = useAssistantStore();

  const speakResponse = useCallback(
    async (res: AIResponse) => {
      setState('speaking');
      await speechService.speak({
        text: res.spoken_response || res.response_text,
        language: prefs.preferred_language,
        rate: prefs.speaking_speed,
        voice: prefs.preferred_voice,
        onDone: () => {
          setState(res.suggested_follow_up.length > 0 ? 'waiting_followup' : 'idle');
        },
        onError: () => {
          setState('waiting_followup');
        },
      });
    },
    [prefs.preferred_language, prefs.preferred_voice, prefs.speaking_speed, setState]
  );

  const handleApiFailure = useCallback(
    async (err: unknown) => {
      hapticsService.error(prefs.haptic_feedback);
      if (err instanceof ApiError && err.isOffline) {
        setState('offline', pack.home.offlineNotice);
        await speechService.speak({
          text: pack.home.offlineNotice,
          language: prefs.preferred_language,
          rate: prefs.speaking_speed,
        });
        return;
      }
      const msg =
        err instanceof Error ? err.message : 'Something went wrong while analyzing your request.';
      setState('error', msg);
      await speechService.speak({
        text: msg,
        language: prefs.preferred_language,
        rate: prefs.speaking_speed,
      });
    },
    [pack.home.offlineNotice, prefs.haptic_feedback, prefs.preferred_language, prefs.speaking_speed, setState]
  );

  const stopSpeaking = useCallback(async () => {
    await speechService.stop();
    hapticsService.tap(prefs.haptic_feedback);
    setState(sessionId ? 'waiting_followup' : 'idle');
  }, [prefs.haptic_feedback, sessionId, setState]);

  const analyzeImageUri = useCallback(
    async (uri: string, feature: FeatureMode, question?: string) => {
      const prompt = question?.trim() || pack.modules[feature].defaultPrompt;
      setActiveFeature(feature);
      setState('processing');
      addTurn('user', prompt);

      try {
        let res: AIResponse;
        if (feature === 'readanything') {
          res = await apiClient.readText({
            uri,
            question: prompt,
            feature,
            language: prefs.preferred_language,
            sessionId,
          });
        } else if (feature === 'currencysense') {
          res = await apiClient.recognizeCurrency({
            uri,
            question: prompt,
            feature,
            language: prefs.preferred_language,
            sessionId,
          });
        } else if (feature === 'smartshop') {
          res = await apiClient.identifyObject({
            uri,
            question: prompt,
            feature,
            language: prefs.preferred_language,
            sessionId,
          });
        } else {
          res = await apiClient.analyzeImage({
            uri,
            question: prompt,
            feature,
            language: prefs.preferred_language,
            sessionId,
          });
        }

        hapticsService.success(prefs.haptic_feedback);
        setLastResponse(res);
        addTurn('assistant', res.response_text, res);
        await speakResponse(res);
        return res;
      } catch (err) {
        await handleApiFailure(err);
        return null;
      }
    },
    [
      addTurn,
      handleApiFailure,
      pack.modules,
      prefs.haptic_feedback,
      prefs.preferred_language,
      sessionId,
      setActiveFeature,
      setLastResponse,
      setState,
      speakResponse,
    ]
  );

  const captureFromCamera = useCallback(
    async (feature: FeatureMode, question?: string) => {
      if (!cameraPermission?.granted) {
        const res = await requestCameraPermission();
        if (!res.granted) {
          const denied = 'Camera permission is required to capture a photo.';
          setState('error', denied);
          await speechService.speak({
            text: denied,
            language: prefs.preferred_language,
            rate: prefs.speaking_speed,
          });
          return null;
        }
      }

      if (!cameraRef?.current) {
        setState('error', 'Camera is still initializing. Please try again.');
        return null;
      }

      try {
        setState('capturing');
        hapticsService.capture(prefs.haptic_feedback);
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.72,
          skipProcessing: false,
        });
        if (!photo?.uri) {
          throw new Error('Could not capture a photo.');
        }
        return await analyzeImageUri(photo.uri, feature, question);
      } catch (err) {
        await handleApiFailure(err);
        return null;
      }
    },
    [
      analyzeImageUri,
      cameraPermission?.granted,
      cameraRef,
      handleApiFailure,
      prefs.haptic_feedback,
      prefs.preferred_language,
      prefs.speaking_speed,
      requestCameraPermission,
      setState,
    ]
  );

  const askFollowUpOrCommand = useCallback(
    async (inputText: string, featureOverride?: FeatureMode) => {
      const command = parseVoiceCommand(inputText);

      if (command.type === 'stop_speaking') {
        await stopSpeaking();
        return;
      }
      if (command.type === 'navigate') {
        hapticsService.tap(prefs.haptic_feedback);
        if (command.target === 'human-connect') router.push('/human-connect');
        else if (command.target === 'history') router.push('/(tabs)/history');
        else if (command.target === 'profile') router.push('/(tabs)/profile');
        else if (command.target === 'explore') router.push('/(tabs)/explore');
        else router.push('/(tabs)');
        return;
      }
      if (command.type === 'module') {
        setActiveFeature(command.feature);
        if (cameraRef?.current) {
          await captureFromCamera(command.feature, command.prompt);
          return;
        }
        router.push({ pathname: '/module/[id]', params: { id: command.feature, prompt: command.prompt } });
        return;
      }
      if (command.type === 'capture' && cameraRef?.current) {
        await captureFromCamera(featureOverride ?? command.feature, command.prompt);
        return;
      }

      const feature = featureOverride ?? activeFeature;
      setState('processing');
      addTurn('user', inputText.trim());
      try {
        const res = await apiClient.converse({
          session_id: sessionId,
          message: inputText.trim(),
          feature,
          language: prefs.preferred_language,
        });
        hapticsService.success(prefs.haptic_feedback);
        setLastResponse(res);
        addTurn('assistant', res.response_text, res);
        await speakResponse(res);
      } catch (err) {
        await handleApiFailure(err);
      }
    },
    [
      activeFeature,
      addTurn,
      cameraRef,
      captureFromCamera,
      handleApiFailure,
      prefs.haptic_feedback,
      prefs.preferred_language,
      sessionId,
      setActiveFeature,
      setLastResponse,
      setState,
      speakResponse,
      stopSpeaking,
    ]
  );

  const toggleVoiceRecording = useCallback(
    async (featureOverride?: FeatureMode): Promise<string | null> => {
      if (isRecording) {
        try {
          setIsRecording(false);
          setState('processing');
          await audioRecorder.stop();
          const uri = audioRecorder.uri;
          if (!uri) {
            setState('error', 'No audio was recorded.');
            return null;
          }
          const transcript = await apiClient.transcribeAudio({
            uri,
            language: prefs.preferred_language,
          });
          if (transcript.text?.trim()) {
            await askFollowUpOrCommand(transcript.text, featureOverride);
            return transcript.text;
          }
          setState('error', 'Could not hear a clear question. Please try speaking again or type your question.');
          return null;
        } catch (err) {
          await handleApiFailure(err);
          return null;
        }
      }

      try {
        await speechService.stop();
        const perm = await AudioModule.requestRecordingPermissionsAsync();
        if (!perm.granted) {
          const msg = 'Microphone permission was denied. You can type your question instead.';
          setState('error', msg);
          await speechService.speak({
            text: msg,
            language: prefs.preferred_language,
            rate: prefs.speaking_speed,
          });
          return null;
        }

        hapticsService.listeningStart(prefs.haptic_feedback);
        setState('listening');
        await audioRecorder.prepareToRecordAsync();
        audioRecorder.record();
        setIsRecording(true);
        return null;
      } catch (err) {
        setIsRecording(false);
        await handleApiFailure(err);
        return null;
      }
    },
    [
      askFollowUpOrCommand,
      audioRecorder,
      handleApiFailure,
      isRecording,
      prefs.haptic_feedback,
      prefs.preferred_language,
      prefs.speaking_speed,
      setState,
    ]
  );

  return {
    state,
    activeFeature,
    sessionId,
    lastResponse,
    turns,
    errorMessage,
    isRecording,
    cameraPermission,
    requestCameraPermission,
    captureFromCamera,
    analyzeImageUri,
    askFollowUpOrCommand,
    toggleVoiceRecording,
    stopSpeaking,
    startNewSession,
    setActiveFeature,
  };
}
