import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import { AccessibleButton } from '@/components/AccessibleButton';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

describe('AccessibleButton', () => {
  it('renders semantic accessibility attributes and handles press', async () => {
    const onPress = jest.fn();
    const { getByRole, getByText } = await render(
      <AccessibleButton
        title="Capture Scene"
        accessibilityHint="Takes a photo and reads description"
        onPress={onPress}
      />
    );

    const btn = getByRole('button');
    expect(btn.props.accessibilityLabel).toBe('Capture Scene');
    expect(btn.props.accessibilityHint).toBe('Takes a photo and reads description');
    expect(getByText('Capture Scene')).toBeTruthy();

    await fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not trigger onPress when disabled', async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <AccessibleButton title="Disabled Action" disabled onPress={onPress} />
    );
    const btn = getByRole('button');
    expect(btn.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(btn);
    expect(onPress).not.toHaveBeenCalled();
  });
});
