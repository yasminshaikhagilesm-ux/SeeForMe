import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccessibleButton } from '@/components/AccessibleButton';
import { StatusBanner } from '@/components/StatusBanner';
import { useThemePalette } from '@/hooks/useThemePalette';
import { getLanguagePack } from '@/i18n/strings';
import { apiClient, ApiError } from '@/services/apiClient';
import { speechService } from '@/services/speechService';
import { useAuthStore } from '@/store/useAuthStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { Radius, scaleFont, Spacing, TOUCH_TARGET_MIN } from '@/theme/tokens';

export default function HistoryScreen() {
  const { palette, textScale } = useThemePalette();
  const prefs = usePreferencesStore();
  const pack = getLanguagePack(prefs.preferred_language);
  const token = useAuthStore((s) => s.token);
  const queryClient = useQueryClient();

  const historyQuery = useQuery({
    queryKey: ['history'],
    queryFn: () => apiClient.getHistory(),
    enabled: Boolean(token),
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteHistoryItem(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['history'] });
      speechService.announceScreenReader('History item deleted.');
    },
  });

  const clearAllMutation = useMutation({
    mutationFn: () => apiClient.clearHistory(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['history'] });
      speechService.announceScreenReader('All assistance history cleared.');
    },
  });

  const handleClearAll = () => {
    Alert.alert(
      'Clear All History',
      'Are you sure you want to permanently delete all saved assistance sessions?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: () => clearAllMutation.mutate(),
        },
      ]
    );
  };

  const items = historyQuery.data?.items ?? [];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.backgroundPrimary }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: palette.textPrimary, fontSize: scaleFont(26, textScale) }]}
          >
            {pack.tabs.history}
          </Text>
          {items.length > 0 ? (
            <AccessibleButton
              title="Clear All"
              variant="danger"
              icon="trash"
              loading={clearAllMutation.isPending}
              onPress={handleClearAll}
            />
          ) : null}
        </View>

        <Text style={[styles.subtitle, { color: palette.textSecondary, fontSize: scaleFont(14, textScale) }]}>
          Tap any session to hear the response spoken aloud. Raw camera photos are never stored permanently.
        </Text>

        {!token ? (
          <StatusBanner
            type="info"
            message="You are browsing offline without an active server session. Connect to the backend or sign in to sync history."
          />
        ) : historyQuery.isError ? (
          <StatusBanner
            type="error"
            message={
              historyQuery.error instanceof ApiError
                ? historyQuery.error.message
                : 'Unable to load assistance history.'
            }
          />
        ) : items.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: palette.backgroundSecondary, borderColor: palette.border }]}>
            <Ionicons name="time-outline" size={36} color={palette.textSecondary} />
            <Text style={[styles.emptyText, { color: palette.textSecondary, fontSize: scaleFont(15, textScale) }]}>
              No saved assistance sessions yet.
            </Text>
          </View>
        ) : (
          items.map((item) => (
            <View
              key={item.id}
              style={[
                styles.card,
                { backgroundColor: palette.backgroundSecondary, borderColor: palette.border },
              ]}
            >
              <View style={styles.cardHeader}>
                <Text style={[styles.featureTag, { color: palette.accent, fontSize: scaleFont(12, textScale) }]}>
                  {item.feature.toUpperCase()} • {new Date(item.created_at).toLocaleString()}
                </Text>
                <View style={styles.cardActions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Speak response for ${item.title}`}
                    onPress={() =>
                      speechService.speak({
                        text: item.ai_response,
                        language: prefs.preferred_language,
                        rate: prefs.speaking_speed,
                      })
                    }
                    style={styles.iconBtn}
                  >
                    <Ionicons name="volume-high" size={20} color={palette.accent} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${item.title}`}
                    onPress={() => deleteItemMutation.mutate(item.id)}
                    style={styles.iconBtn}
                  >
                    <Ionicons name="trash-outline" size={20} color={palette.error} />
                  </Pressable>
                </View>
              </View>

              <Text style={[styles.itemTitle, { color: palette.textPrimary, fontSize: scaleFont(16, textScale) }]}>
                {item.title}
              </Text>
              <Text style={[styles.question, { color: palette.textSecondary, fontSize: scaleFont(13, textScale) }]}>
                Asked: {item.user_question}
              </Text>
              <Text style={[styles.answer, { color: palette.textPrimary, fontSize: scaleFont(15, textScale) }]}>
                {item.ai_response}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl, gap: Spacing.md },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontWeight: '700' },
  subtitle: { lineHeight: 20 },
  emptyBox: {
    padding: Spacing.xl,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyText: { textAlign: 'center' },
  card: {
    borderRadius: Radius.md,
    borderWidth: 1.5,
    padding: Spacing.md,
    gap: 6,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  featureTag: { fontWeight: '700', flex: 1 },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconBtn: { minWidth: TOUCH_TARGET_MIN, minHeight: TOUCH_TARGET_MIN, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontWeight: '700' },
  question: { fontStyle: 'italic' },
  answer: { lineHeight: 22 },
});
