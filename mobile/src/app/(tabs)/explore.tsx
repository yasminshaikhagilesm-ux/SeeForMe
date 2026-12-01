import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ModuleCard } from '@/components/ModuleCard';
import { useThemePalette } from '@/hooks/useThemePalette';
import { getLanguagePack } from '@/i18n/strings';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { scaleFont, Spacing } from '@/theme/tokens';

export default function ExploreScreen() {
  const { palette, textScale } = useThemePalette();
  const lang = usePreferencesStore((s) => s.preferred_language);
  const pack = getLanguagePack(lang);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.backgroundPrimary }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.textPrimary, fontSize: scaleFont(26, textScale) }]}
        >
          {pack.tabs.explore}
        </Text>
        <Text style={[styles.subtitle, { color: palette.textSecondary, fontSize: scaleFont(15, textScale) }]}>
          Specialized visual assistance modes tailored for daily independence.
        </Text>

        <ModuleCard
          title={pack.modules.worldlens.title}
          description={pack.modules.worldlens.shortDesc}
          icon="compass"
          onPress={() => router.push({ pathname: '/module/[id]', params: { id: 'worldlens' } })}
        />
        <ModuleCard
          title={pack.modules.readanything.title}
          description={pack.modules.readanything.shortDesc}
          icon="document-text"
          onPress={() => router.push({ pathname: '/module/[id]', params: { id: 'readanything' } })}
        />
        <ModuleCard
          title={pack.modules.smartshop.title}
          description={pack.modules.smartshop.shortDesc}
          icon="cart"
          onPress={() => router.push({ pathname: '/module/[id]', params: { id: 'smartshop' } })}
        />
        <ModuleCard
          title={pack.modules.currencysense.title}
          description={pack.modules.currencysense.shortDesc}
          icon="cash"
          badge="INR+"
          onPress={() => router.push({ pathname: '/module/[id]', params: { id: 'currencysense' } })}
        />
        <ModuleCard
          title={pack.modules.safepath.title}
          description={pack.modules.safepath.shortDesc}
          icon="walk"
          badge="Supplementary"
          onPress={() => router.push({ pathname: '/module/[id]', params: { id: 'safepath' } })}
        />
        <ModuleCard
          title={pack.modules.medassist.title}
          description={pack.modules.medassist.shortDesc}
          icon="medkit"
          badge="Label Reader"
          onPress={() => router.push({ pathname: '/module/[id]', params: { id: 'medassist' } })}
        />
        <ModuleCard
          title={pack.humanConnectTitle}
          description={pack.humanConnectDesc}
          icon="people"
          badge="Trusted Help"
          onPress={() => router.push('/human-connect')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  title: { fontWeight: '700', marginBottom: 4 },
  subtitle: { lineHeight: 22, marginBottom: Spacing.lg },
});
