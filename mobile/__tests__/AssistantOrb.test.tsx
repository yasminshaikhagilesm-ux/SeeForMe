import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import { AssistantOrb } from '@/components/AssistantOrb';
import { AssistantState } from '@/types/seeforme';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('react-native-reanimated', () => {
  const View = require('react-native').View;
  return {
    __esModule: true,
    default: { View },
    Easing: { inOut: () => jest.fn(), ease: jest.fn() },
    useSharedValue: (val: number) => ({ value: val }),
    useAnimatedStyle: () => ({}),
    withRepeat: (val: unknown) => val,
    withTiming: (val: unknown) => val,
  };
});

describe('AssistantOrb', () => {
  const states: AssistantState[] = [
    'idle',
    'listening',
    'capturing',
    'processing',
    'speaking',
    'waiting_followup',
    'error',
    'offline',
  ];

  it.each(states)('renders distinct accessible state label for %s', async (state) => {
    const onPress = jest.fn();
    const { getByRole, getByText } = await render(
      <AssistantOrb
        state={state}
        stateLabel={`Status: ${state}`}
        buttonTitle="Describe Ahead"
        accessibilityHint="Opens camera"
        onPress={onPress}
      />
    );

    const btn = getByRole('button');
    expect(btn.props.accessibilityLabel).toContain(`Status: ${state}`);
    expect(getByText(`Status: ${state}`)).toBeTruthy();
    await fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
