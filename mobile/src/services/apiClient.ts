import {
  AIResponse,
  AssistanceRequest,
  AuthResponse,
  FeatureMode,
  HistoryItem,
  SpeechSynthesisResponse,
  TranscriptionResponse,
  TrustedContact,
  User,
  UserPreferences,
} from '@/types/seeforme';

const DEFAULT_API_URL = 'http://localhost:8000/api/v1';

export function getApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  return (envUrl && envUrl.length > 0 ? envUrl : DEFAULT_API_URL).replace(/\/$/, '');
}

export class ApiError extends Error {
  status: number;
  code: string;
  isOffline: boolean;
  isTimeout: boolean;

  constructor(
    message: string,
    options: { status?: number; code?: string; isOffline?: boolean; isTimeout?: boolean } = {}
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status ?? 0;
    this.code = options.code ?? 'API_ERROR';
    this.isOffline = options.isOffline ?? false;
    this.isTimeout = options.isTimeout ?? false;
  }
}

let tokenGetter: () => string | null = () => null;

export function registerTokenGetter(getter: () => string | null): void {
  tokenGetter = getter;
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    isMultipart?: boolean;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const { method = 'GET', body, isMultipart = false, timeoutMs = 25000 } = options;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {};
  const token = tokenGetter();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!isMultipart && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: isMultipart
        ? (body as FormData)
        : body !== undefined
          ? JSON.stringify(body)
          : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    let parsed: Record<string, unknown> | null = null;
    if (text) {
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        parsed = null;
      }
    }

    if (!response.ok) {
      const detail =
        (parsed?.detail as string | undefined) ||
        (parsed?.message as string | undefined) ||
        `Request failed with status ${response.status}.`;
      const code =
        (parsed?.code as string | undefined) ||
        (response.status === 503 ? 'AI_PROVIDER_UNAVAILABLE' : 'HTTP_ERROR');
      throw new ApiError(detail, { status: response.status, code });
    }

    return (parsed ?? {}) as T;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('The request timed out. Please try again.', {
        code: 'TIMEOUT',
        isTimeout: true,
      });
    }
    throw new ApiError(
      'Unable to reach SeeForMe services. Please check your internet connection.',
      {
        code: 'OFFLINE_OR_NETWORK_ERROR',
        isOffline: true,
      }
    );
  } finally {
    clearTimeout(timeout);
  }
}

export interface ImageUploadPayload {
  uri: string;
  name?: string;
  type?: string;
  question?: string;
  feature?: FeatureMode;
  language?: string;
  sessionId?: string | null;
}

function buildImageFormData(payload: ImageUploadPayload): FormData {
  const form = new FormData();
  form.append('file', {
    uri: payload.uri,
    name: payload.name ?? 'capture.jpg',
    type: payload.type ?? 'image/jpeg',
  } as unknown as Blob);
  if (payload.question) form.append('question', payload.question);
  if (payload.feature) form.append('feature', payload.feature);
  if (payload.language) form.append('language', payload.language);
  if (payload.sessionId) form.append('session_id', payload.sessionId);
  return form;
}

export const apiClient = {
  // Auth
  register: (payload: { email: string; password: string; full_name: string; device_name?: string }) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: payload }),

  login: (payload: { email: string; password: string; device_name?: string }) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: payload }),

  guestSession: (payload: { device_name?: string; preferred_language?: string }) =>
    request<AuthResponse>('/auth/guest', { method: 'POST', body: payload }),

  logout: () => request<{ message: string }>('/auth/logout', { method: 'POST' }),

  me: () => request<User>('/auth/me'),

  forgotPassword: (email: string) =>
    request<{ message: string; dev_reset_token?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    }),

  resetPassword: (payload: { email: string; reset_token: string; new_password: string }) =>
    request<{ message: string }>('/auth/reset-password', { method: 'POST', body: payload }),

  // AI endpoints
  analyzeImage: (payload: ImageUploadPayload) =>
    request<AIResponse>('/ai/analyze-image', {
      method: 'POST',
      body: buildImageFormData(payload),
      isMultipart: true,
      timeoutMs: 35000,
    }),

  readText: (payload: ImageUploadPayload) =>
    request<AIResponse>('/ai/read-text', {
      method: 'POST',
      body: buildImageFormData({ ...payload, feature: 'readanything' }),
      isMultipart: true,
      timeoutMs: 35000,
    }),

  identifyObject: (payload: ImageUploadPayload) =>
    request<AIResponse>('/ai/identify-object', {
      method: 'POST',
      body: buildImageFormData(payload),
      isMultipart: true,
      timeoutMs: 35000,
    }),

  recognizeCurrency: (payload: ImageUploadPayload) =>
    request<AIResponse>('/ai/recognize-currency', {
      method: 'POST',
      body: buildImageFormData({ ...payload, feature: 'currencysense' }),
      isMultipart: true,
      timeoutMs: 35000,
    }),

  converse: (payload: {
    session_id?: string | null;
    message: string;
    feature?: FeatureMode;
    language?: string;
  }) =>
    request<AIResponse>('/ai/conversation', {
      method: 'POST',
      body: payload,
      timeoutMs: 30000,
    }),

  transcribeAudio: (payload: { uri: string; language?: string; mimeType?: string }) => {
    const form = new FormData();
    form.append('file', {
      uri: payload.uri,
      name: 'question.m4a',
      type: payload.mimeType ?? 'audio/mp4',
    } as unknown as Blob);
    if (payload.language) form.append('language', payload.language);
    return request<TranscriptionResponse>('/ai/transcribe-audio', {
      method: 'POST',
      body: form,
      isMultipart: true,
      timeoutMs: 30000,
    });
  },

  synthesizeSpeech: (payload: { text: string; language: string; voice: string; rate: number }) =>
    request<SpeechSynthesisResponse>('/ai/synthesize-speech', {
      method: 'POST',
      body: payload,
    }),

  // History
  getHistory: () => request<{ items: HistoryItem[]; total: number }>('/history'),
  getHistoryItem: (id: string) => request<HistoryItem>(`/history/${id}`),
  deleteHistoryItem: (id: string) => request<{ message: string }>(`/history/${id}`, { method: 'DELETE' }),
  clearHistory: () => request<{ message: string }>('/history', { method: 'DELETE' }),

  // Preferences
  getPreferences: () => request<UserPreferences>('/preferences'),
  updatePreferences: (patch: Partial<UserPreferences>) =>
    request<UserPreferences>('/preferences', { method: 'PATCH', body: patch }),

  // Human Connect & Consents
  getTrustedContacts: () => request<TrustedContact[]>('/trusted-contacts'),
  createTrustedContact: (payload: {
    name: string;
    relationship_label: string;
    phone: string;
    email?: string;
    is_emergency: boolean;
  }) => request<TrustedContact>('/trusted-contacts', { method: 'POST', body: payload }),
  deleteTrustedContact: (id: string) =>
    request<{ message: string }>(`/trusted-contacts/${id}`, { method: 'DELETE' }),
  requestAssistance: (payload: {
    contact_id?: string | null;
    reason: string;
    camera_share_consented: boolean;
    location_share_consented: boolean;
    approximate_location?: string | null;
  }) => request<AssistanceRequest>('/assistance/request', { method: 'POST', body: payload }),
  recordConsent: (consent_type: 'camera_sharing' | 'location_sharing' | 'history_retention', granted: boolean) =>
    request('/consents', { method: 'POST', body: { consent_type, granted } }),
};
