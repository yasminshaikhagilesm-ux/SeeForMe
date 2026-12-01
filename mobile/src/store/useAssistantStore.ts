import { create } from 'zustand';

import {
  AIResponse,
  AssistantState,
  ConversationTurn,
  FeatureMode,
} from '@/types/seeforme';

interface AssistantStoreState {
  state: AssistantState;
  activeFeature: FeatureMode;
  sessionId: string | null;
  lastResponse: AIResponse | null;
  turns: ConversationTurn[];
  errorMessage: string | null;
  setState: (state: AssistantState, errorMessage?: string | null) => void;
  setActiveFeature: (feature: FeatureMode) => void;
  startNewSession: (feature?: FeatureMode) => void;
  addTurn: (role: 'user' | 'assistant', text: string, response?: AIResponse) => void;
  setLastResponse: (response: AIResponse) => void;
}

export const useAssistantStore = create<AssistantStoreState>((set) => ({
  state: 'idle',
  activeFeature: 'worldlens',
  sessionId: null,
  lastResponse: null,
  turns: [],
  errorMessage: null,

  setState: (state, errorMessage = null) => set({ state, errorMessage }),

  setActiveFeature: (activeFeature) => set({ activeFeature }),

  startNewSession: (feature) =>
    set((prev) => ({
      activeFeature: feature ?? prev.activeFeature,
      sessionId: null,
      lastResponse: null,
      turns: [],
      errorMessage: null,
      state: 'idle',
    })),

  addTurn: (role, text, response) =>
    set((prev) => ({
      turns: [
        ...prev.turns,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role,
          text,
          timestamp: new Date().toISOString(),
          response,
        },
      ],
    })),

  setLastResponse: (response) =>
    set({
      lastResponse: response,
      sessionId: response.session_id ?? null,
    }),
}));
