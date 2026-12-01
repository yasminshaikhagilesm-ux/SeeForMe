import { parseVoiceCommand } from '@/services/voiceCommandParser';

describe('parseVoiceCommand', () => {
  it('parses wake phrase for WorldLens scene capture', () => {
    const action = parseVoiceCommand('Hey SeeForMe, what am I looking at?');
    expect(action.type).toBe('capture');
    if (action.type === 'capture') {
      expect(action.feature).toBe('worldlens');
    }
  });

  it('routes reading, currency, and medicine commands to the right modules', () => {
    expect(parseVoiceCommand('Read this document')).toMatchObject({
      type: 'module',
      feature: 'readanything',
    });
    expect(parseVoiceCommand('What is the denomination of this rupee note?')).toMatchObject({
      type: 'module',
      feature: 'currencysense',
    });
    expect(parseVoiceCommand('Read this medicine label dosage')).toMatchObject({
      type: 'module',
      feature: 'medassist',
    });
  });

  it('supports Hindi commands and stop speaking', () => {
    expect(parseVoiceCommand('बोलना बंद करो')).toEqual({ type: 'stop_speaking' });
    expect(parseVoiceCommand('मदद बुलाओ')).toEqual({
      type: 'navigate',
      target: 'human-connect',
    });
  });
});
