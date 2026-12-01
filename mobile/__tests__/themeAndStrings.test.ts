import { getGreetingForHour, getLanguagePack } from '@/i18n/strings';
import { resolvePalette, scaleFont } from '@/theme/tokens';

describe('design system tokens & localization', () => {
  it('resolves dark, light, and high-contrast palettes accurately', () => {
    expect(resolvePalette('dark', false).backgroundPrimary).toBe('#0D0F12');
    expect(resolvePalette('dark', false).accent).toBe('#B7A17A');
    expect(resolvePalette('dark', true).backgroundPrimary).toBe('#000000');
    expect(resolvePalette('light', true).textPrimary).toBe('#000000');
  });

  it('clamps dynamic font scale within accessible bounds', () => {
    expect(scaleFont(16, 1.0)).toBe(16);
    expect(scaleFont(16, 1.5)).toBe(24);
    expect(scaleFont(16, 0.2)).toBe(14);
    expect(scaleFont(16, 3.0)).toBe(26);
  });

  it('returns English and Hindi language packs with time-aware greetings', () => {
    const en = getLanguagePack('en');
    const hi = getLanguagePack('hi');
    expect(getGreetingForHour(9, en)).toBe('Good morning');
    expect(getGreetingForHour(20, hi)).toBe('शुभ संध्या');
    expect(hi.modules.safepath.disclaimer).toBeTruthy();
  });
});
