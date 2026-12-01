import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { AccessibleButton } from '@/components/AccessibleButton';
import { AccessibleInput } from '@/components/AccessibleInput';
import { StatusBanner } from '@/components/StatusBanner';
import { useThemePalette } from '@/hooks/useThemePalette';
import { apiClient, ApiError } from '@/services/apiClient';
import { speechService } from '@/services/speechService';
import { useAuthStore } from '@/store/useAuthStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { Radius, scaleFont, Spacing, TOUCH_TARGET_MIN } from '@/theme/tokens';

const contactSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  relationship_label: z.string().min(1, 'Relationship is required'),
  phone: z.string().min(5, 'Valid phone number is required'),
  email: z.string().optional(),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export default function HumanConnectScreen() {
  const { palette, textScale } = useThemePalette();
  const token = useAuthStore((s) => s.token);
  const prefs = usePreferencesStore();
  const queryClient = useQueryClient();

  const [reason, setReason] = useState('I need human assistance identifying what is in front of me.');
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [cameraConsent, setCameraConsent] = useState(false);
  const [locationConsent, setLocationConsent] = useState(false);
  const [approxLocation, setApproxLocation] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(
    null
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', relationship_label: 'Family', phone: '', email: '' },
  });

  const contactsQuery = useQuery({
    queryKey: ['trusted-contacts'],
    queryFn: () => apiClient.getTrustedContacts(),
    enabled: Boolean(token),
  });

  const addContactMutation = useMutation({
    mutationFn: (values: ContactFormValues) =>
      apiClient.createTrustedContact({
        name: values.name.trim(),
        relationship_label: values.relationship_label.trim(),
        phone: values.phone.trim(),
        email: values.email?.trim() || undefined,
        is_emergency: true,
      }),
    onSuccess: () => {
      reset();
      queryClient.invalidateQueries({ queryKey: ['trusted-contacts'] });
      setBanner({ type: 'success', message: 'Trusted contact saved.' });
      speechService.announceScreenReader('Trusted contact saved.');
    },
    onError: (err) => {
      setBanner({
        type: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to save contact.',
      });
    },
  });

  const deleteContactMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteTrustedContact(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trusted-contacts'] });
      setBanner({ type: 'info', message: 'Trusted contact removed.' });
    },
  });

  const requestHelpMutation = useMutation({
    mutationFn: async () => {
      if (cameraConsent) {
        await apiClient.recordConsent('camera_sharing', true);
      }
      if (locationConsent) {
        await apiClient.recordConsent('location_sharing', true);
      }
      return apiClient.requestAssistance({
        contact_id: selectedContactId,
        reason: reason.trim(),
        camera_share_consented: cameraConsent,
        location_share_consented: locationConsent,
        approximate_location: locationConsent ? approxLocation : null,
      });
    },
    onSuccess: () => {
      const msg = 'Human assistance request recorded. You can also call your contact directly below.';
      setBanner({ type: 'success', message: msg });
      speechService.speak({
        text: msg,
        language: prefs.preferred_language,
        rate: prefs.speaking_speed,
      });
    },
    onError: (err) => {
      setBanner({
        type: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to submit assistance request.',
      });
    },
  });

  const handleToggleLocationConsent = async (granted: boolean) => {
    if (!granted) {
      setLocationConsent(false);
      setApproxLocation(null);
      return;
    }
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      setLocationConsent(false);
      setBanner({
        type: 'error',
        message: 'Location permission was denied. Your location will not be shared.',
      });
      return;
    }
    setLocationConsent(true);
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setApproxLocation(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
    } catch {
      setApproxLocation('Approximate location unavailable');
    }
  };

  const contacts = contactsQuery.data ?? [];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.backgroundPrimary }]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={24} color={palette.textPrimary} />
          </Pressable>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: palette.textPrimary, fontSize: scaleFont(24, textScale) }]}
          >
            Human Connect
          </Text>
        </View>

        <Text style={[styles.subtitle, { color: palette.textSecondary, fontSize: scaleFont(14, textScale) }]}>
          Connect with trusted people when AI assistance is uncertain. Camera and location are never shared without your explicit permission.
        </Text>

        {banner ? <StatusBanner type={banner.type} message={banner.message} /> : null}

        {/* Request Assistance */}
        <View style={[styles.card, { backgroundColor: palette.backgroundSecondary, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.accent, fontSize: scaleFont(13, textScale) }]}>
            Request Assistance
          </Text>

          <AccessibleInput
            label="What do you need help with?"
            value={reason}
            onChangeText={setReason}
            multiline
          />

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: palette.textPrimary, fontSize: scaleFont(14, textScale) }]}>
              Consent to share live camera view (explicit opt-in)
            </Text>
            <Switch
              accessibilityLabel="Consent to share live camera view"
              value={cameraConsent}
              onValueChange={setCameraConsent}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: palette.textPrimary, fontSize: scaleFont(14, textScale) }]}>
              Consent to share approximate location
            </Text>
            <Switch
              accessibilityLabel="Consent to share approximate location"
              value={locationConsent}
              onValueChange={handleToggleLocationConsent}
            />
          </View>

          {locationConsent && approxLocation ? (
            <Text style={[styles.locNote, { color: palette.textSecondary, fontSize: scaleFont(12, textScale) }]}>
              Coordinates ready to share: {approxLocation}
            </Text>
          ) : null}

          <AccessibleButton
            title="Send Assistance Request"
            icon="paper-plane"
            loading={requestHelpMutation.isPending}
            onPress={() => requestHelpMutation.mutate()}
          />
        </View>

        {/* Trusted Contacts List */}
        <View style={[styles.card, { backgroundColor: palette.backgroundSecondary, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.accent, fontSize: scaleFont(13, textScale) }]}>
            Trusted Contacts
          </Text>

          {contacts.length === 0 ? (
            <Text style={[styles.emptyText, { color: palette.textSecondary, fontSize: scaleFont(14, textScale) }]}>
              No trusted contacts saved yet. Add one below for quick calling and assistance requests.
            </Text>
          ) : (
            contacts.map((c) => (
              <View
                key={c.id}
                style={[
                  styles.contactRow,
                  {
                    borderColor: selectedContactId === c.id ? palette.accent : palette.border,
                    backgroundColor: palette.backgroundElevated,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${c.name}, ${c.relationship_label}`}
                  onPress={() => setSelectedContactId(c.id)}
                  style={styles.contactInfo}
                >
                  <Text style={[styles.contactName, { color: palette.textPrimary, fontSize: scaleFont(16, textScale) }]}>
                    {c.name} ({c.relationship_label})
                  </Text>
                  <Text style={[styles.contactPhone, { color: palette.textSecondary, fontSize: scaleFont(14, textScale) }]}>
                    {c.phone}
                  </Text>
                </Pressable>
                <AccessibleButton
                  title="Call"
                  icon="call"
                  onPress={() => Linking.openURL(`tel:${c.phone}`)}
                  accessibilityLabel={`Call ${c.name}`}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${c.name}`}
                  onPress={() => deleteContactMutation.mutate(c.id)}
                  style={styles.deleteBtn}
                >
                  <Ionicons name="trash-outline" size={20} color={palette.error} />
                </Pressable>
              </View>
            ))
          )}
        </View>

        {/* Add Trusted Contact Form */}
        <View style={[styles.card, { backgroundColor: palette.backgroundSecondary, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.accent, fontSize: scaleFont(13, textScale) }]}>
            Add Trusted Contact
          </Text>

          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, value } }) => (
              <AccessibleInput
                label="Contact Name"
                value={value}
                onChangeText={onChange}
                placeholder="Rohan Verma"
                error={errors.name?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="relationship_label"
            render={({ field: { onChange, value } }) => (
              <AccessibleInput
                label="Relationship"
                value={value}
                onChangeText={onChange}
                placeholder="Family / Caregiver / Friend"
                error={errors.relationship_label?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="phone"
            render={({ field: { onChange, value } }) => (
              <AccessibleInput
                label="Phone Number"
                value={value}
                onChangeText={onChange}
                placeholder="+91 98765 43210"
                keyboardType="phone-pad"
                error={errors.phone?.message}
              />
            )}
          />
          <AccessibleButton
            title="Save Trusted Contact"
            variant="secondary"
            icon="person-add"
            loading={addContactMutation.isPending}
            onPress={handleSubmit((vals) => addContactMutation.mutate(vals))}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl, gap: Spacing.md },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  backBtn: { minWidth: TOUCH_TARGET_MIN, minHeight: TOUCH_TARGET_MIN, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '700' },
  subtitle: { lineHeight: 20 },
  card: {
    borderRadius: Radius.md,
    borderWidth: 1.5,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  sectionTitle: { fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  switchLabel: { flex: 1, paddingRight: Spacing.sm },
  locNote: { fontStyle: 'italic' },
  emptyText: { lineHeight: 20 },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm,
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    gap: Spacing.sm,
  },
  contactInfo: { flex: 1 },
  contactName: { fontWeight: '700' },
  contactPhone: { marginTop: 2 },
  deleteBtn: { minWidth: TOUCH_TARGET_MIN, minHeight: TOUCH_TARGET_MIN, alignItems: 'center', justifyContent: 'center' },
});
