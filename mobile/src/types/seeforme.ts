export type FeatureMode =
  | 'worldlens'
  | 'readanything'
  | 'smartshop'
  | 'currencysense'
  | 'safepath'
  | 'medassist'
  | 'general';

export type AssistantState =
  | 'idle'
  | 'listening'
  | 'capturing'
  | 'processing'
  | 'speaking'
  | 'waiting_followup'
  | 'error'
  | 'offline';

export type LanguageCode = 'en' | 'hi';

export type ThemePreference = 'dark' | 'light' | 'system';

export interface DetectedObject {
  label: string;
  confidence: number;
  position_hint?: string | null;
}

export interface ProviderInfo {
  provider: string;
  model: string;
  is_simulated: boolean;
}

export interface AIResponse {
  response_text: string;
  spoken_response: string;
  detected_objects: DetectedObject[];
  extracted_text: string;
  text_chunks?: string[];
  confidence: number;
  intent: FeatureMode;
  warnings: string[];
  requires_human_assistance: boolean;
  suggested_follow_up: string[];
  session_id?: string | null;
  history_id?: string | null;
  provider_info?: ProviderInfo | null;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  is_guest: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_at: string;
  user: User;
}

export interface UserPreferences {
  preferred_language: LanguageCode | string;
  preferred_voice: string;
  speaking_speed: number;
  text_scale: number;
  haptic_feedback: boolean;
  voice_first_navigation: boolean;
  high_contrast: boolean;
  reduced_motion: boolean;
  theme: ThemePreference;
  save_history: boolean;
  updated_at?: string;
}

export interface HistoryItem {
  id: string;
  conversation_session_id?: string | null;
  title: string;
  feature: string;
  user_question: string;
  ai_response: string;
  confidence: number;
  image_reference?: string | null;
  created_at: string;
}

export interface TrustedContact {
  id: string;
  name: string;
  relationship_label: string;
  phone: string;
  email?: string | null;
  is_emergency: boolean;
  created_at: string;
}

export interface AssistanceRequest {
  id: string;
  contact_id?: string | null;
  reason: string;
  camera_share_consented: boolean;
  location_share_consented: boolean;
  approximate_location?: string | null;
  status: string;
  created_at: string;
}

export interface ConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  response?: AIResponse;
}

export interface TranscriptionResponse {
  text: string;
  language: string;
  confidence: number;
  provider_info: ProviderInfo;
}

export interface SpeechSynthesisResponse {
  text: string;
  language: string;
  voice: string;
  rate: number;
  playback_strategy: 'client_tts' | 'audio_base64';
  audio_base64?: string | null;
  mime_type?: string | null;
  provider_info: ProviderInfo;
}
