import { FeatureMode } from '@/types/seeforme';

export type VoiceCommandAction =
  | { type: 'module'; feature: FeatureMode; prompt: string }
  | { type: 'navigate'; target: 'home' | 'explore' | 'history' | 'profile' | 'human-connect' }
  | { type: 'stop_speaking' }
  | { type: 'capture'; feature: FeatureMode; prompt: string }
  | { type: 'question'; prompt: string };

/**
 * Deterministic voice command parser supporting English & Hindi spoken requests
 * including phrases like "Hey SeeForMe, what am I looking at?".
 */
export function parseVoiceCommand(rawInput: string): VoiceCommandAction {
  const cleaned = rawInput
    .trim()
    .replace(/^(hey\s+)?see\s*for\s*me[,:\s]*/i, '')
    .trim();
  const lower = cleaned.toLowerCase();

  if (!lower) {
    return { type: 'capture', feature: 'worldlens', prompt: 'Describe what is in front of me.' };
  }

  if (
    lower === 'stop' ||
    lower === 'stop speaking' ||
    lower === 'quiet' ||
    lower === 'रुको' ||
    lower === 'बोलना बंद करो'
  ) {
    return { type: 'stop_speaking' };
  }

  if (lower.includes('history') || lower.includes('इतिहास')) {
    return { type: 'navigate', target: 'history' };
  }
  if (lower.includes('profile') || lower.includes('settings') || lower.includes('प्रोफ़ाइल')) {
    return { type: 'navigate', target: 'profile' };
  }
  if (lower.includes('explore') || lower.includes('tools') || lower.includes('एक्सप्लोर')) {
    return { type: 'navigate', target: 'explore' };
  }
  if (
    lower.includes('human connect') ||
    lower.includes('trusted contact') ||
    lower.includes('call help') ||
    lower.includes('emergency') ||
    lower.includes('मदद बुलाओ')
  ) {
    return { type: 'navigate', target: 'human-connect' };
  }

  if (
    lower.includes('currency') ||
    lower.includes('banknote') ||
    lower.includes('rupee') ||
    lower.includes('note') ||
    lower.includes('denomination') ||
    lower.includes('नोट') ||
    lower.includes('रुपये')
  ) {
    return { type: 'module', feature: 'currencysense', prompt: cleaned };
  }

  if (
    lower.includes('medicine') ||
    lower.includes('prescription') ||
    lower.includes('dosage') ||
    lower.includes('pill') ||
    lower.includes('tablet') ||
    lower.includes('दवा')
  ) {
    return { type: 'module', feature: 'medassist', prompt: cleaned };
  }

  if (
    lower.includes('read') ||
    lower.includes('document') ||
    lower.includes('menu') ||
    lower.includes('sign') ||
    lower.includes('text') ||
    lower.includes('पढ़ो') ||
    lower.includes('लिखा')
  ) {
    return { type: 'module', feature: 'readanything', prompt: cleaned };
  }

  if (
    lower.includes('shop') ||
    lower.includes('product') ||
    lower.includes('price') ||
    lower.includes('ingredient') ||
    lower.includes('expiry') ||
    lower.includes('milk') ||
    lower.includes('कीमत')
  ) {
    return { type: 'module', feature: 'smartshop', prompt: cleaned };
  }

  if (
    lower.includes('path') ||
    lower.includes('stairs') ||
    lower.includes('obstacle') ||
    lower.includes('walk') ||
    lower.includes('doorway') ||
    lower.includes('रास्ता') ||
    lower.includes('सीढ़ी')
  ) {
    return { type: 'module', feature: 'safepath', prompt: cleaned };
  }

  if (
    lower.includes('what am i looking at') ||
    lower.includes('in front of me') ||
    lower.includes('surroundings') ||
    lower.includes('describe') ||
    lower.includes('आसपास') ||
    lower.includes('सामने')
  ) {
    return { type: 'capture', feature: 'worldlens', prompt: cleaned };
  }

  return { type: 'question', prompt: cleaned };
}
