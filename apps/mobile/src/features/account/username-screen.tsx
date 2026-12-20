import { endpoints, usernameSchema, type UsernameCheck } from '@repo/contracts';
import { useQuery } from '@tanstack/react-query';
import { useNavigation, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Avatar, Button, Spinner, Text, Toast } from '../../design-system/components';
import { useLargeText } from '../../design-system/use-large-text';
import { announce } from '../../lib/a11y/announce';
import { api } from '../../lib/api';
import { ApiError } from '../../lib/api/api-error';
import { useOnline } from '../../lib/api/online';
import { queryClient } from '../../lib/api/query-client';
import { profileQuery } from './queries';
import { OfflineNotice, showToast, useHeaderDivider } from '../shell';

const CHECK_AFTER_MS = 500;
const CHECK_TIMEOUT_MS = 10_000;

type Status = 'rules' | 'checking' | 'failed' | 'offline' | UsernameCheck['result'];

function checkName(username: string, signal: AbortSignal) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('timeout'));
    }, CHECK_TIMEOUT_MS);
  });
  return Promise.race([
    api.call(endpoints.checkUsername, { query: { username } }, { signal }),
    timeout,
  ]).finally(() => {
    clearTimeout(timer);
  });
}

/**
 * The name's check, 500 ms after the last key (DS-05 11.2). A name that breaks the rules, or is
 * the player's already, is not checked. `refused` is a save's answer, which outranks the check's.
 */
function useCheck(name: string, current: string | undefined, refused: UsernameCheck | undefined) {
  const [settled, setSettled] = useState(name);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(name);
    }, CHECK_AFTER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [name]);
  const valid = name !== current && usernameSchema.safeParse(name).success;
  const query = useQuery({
    queryKey: ['usernameCheck', settled],
    queryFn: ({ signal }) => checkName(settled, signal),
    enabled: valid && settled === name,
    retry: false,
    meta: { persist: false },
  });
  if (!valid) return { status: 'rules' as const };
  if (refused) return { status: refused.result, check: refused };
  if (settled !== name || query.isPending) return { status: 'checking' as const };
  if (query.isError) return { status: 'failed' as const };
  return { status: query.data.result, check: query.data };
}

/** The player's username, checked as they type and saved on Save (DS-05 board 11, ONB-07). */
export function UsernameScreen() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const navigation = useNavigation();
  const online = useOnline();
  const reduceMotion = useReducedMotion();
  const headerHeight = useHeaderHeight();
  const onScroll = useHeaderDivider();
  const largeText = useLargeText();
  const { data: profile } = useQuery(profileQuery());
  const [name, setName] = useState('');
  const [refused, setRefused] = useState<{ name: string; check: UsernameCheck }>();
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const checked = useCheck(
    name,
    profile?.username,
    refused?.name === name ? refused.check : undefined,
  );
  const status: Status = online ? checked.status : 'offline';
  const suggestions = checked.check?.result === 'taken' ? checked.check.suggestions : [];
  const canSave = status === 'available' || status === 'failed';
  const error = status === 'taken' || status === 'not_allowed';
  const message = {
    rules: t('username.rules'),
    checking: t('username.checking'),
    available: t('username.available'),
    taken: t('username.taken'),
    not_allowed: t('username.notAllowed'),
    failed: t('username.checkFailed'),
    offline: t('username.offline'),
  }[status];

  // Each answer is said where focus is, never moving it (DS-05 11.3 to 11.6).
  useEffect(() => {
    if (status !== 'rules' && status !== 'checking') announce(message);
  }, [status, message]);

  const save = async () => {
    setSaving(true);
    setSaveFailed(false);
    try {
      const saved = await api.call(endpoints.updateProfile, { body: { username: name } });
      queryClient.setQueryData(profileQuery().queryKey, saved);
      showToast({ message: t('username.saved'), icon: 'check' });
      // Swiped away mid-save, the screen is gone: going back would leave whichever is showing.
      if (navigation.isFocused()) router.back();
    } catch (failure) {
      const code = failure instanceof ApiError ? failure.code : undefined;
      if (code === 'username_taken') {
        // Taken since its check: ask again, for names to try instead.
        const check = await checkName(name, new AbortController().signal).catch(() => undefined);
        setRefused({ name, check: check ?? { result: 'taken', suggestions: [] } });
      } else if (code === 'username_not_allowed')
        setRefused({ name, check: { result: 'not_allowed' } });
      else setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const tone = {
    available: theme.colors.success,
    taken: theme.colors.error,
    not_allowed: theme.colors.error,
  }[status as string];
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      style={styles.root}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
      >
        <OfflineNotice />
        {profile && (
          <View
            accessible
            accessibilityLabel={t('username.nowLabel', { username: profile.username })}
            style={[styles.identity, largeText && styles.stacked]}
          >
            <Avatar username={profile.username} size={64} />
            <View style={styles.identityText}>
              <Text variant="footnote" color={theme.colors.textSecondary}>
                {t('username.now')}
              </Text>
              <Text variant="headline">{profile.username}</Text>
            </View>
          </View>
        )}
        <View style={styles.fieldBox}>
          <Text variant="callout" weight={600} importantForAccessibility="no" accessible={false}>
            {t('username.field')}
          </Text>
          <TextInput
            accessibilityLabel={t('username.field')}
            value={name}
            onChangeText={setName}
            editable={online && !saving}
            autoFocus
            autoCorrect={false}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            importantForAutofill="no"
            maxLength={20}
            returnKeyType="done"
            cursorColor={theme.colors.textPrimary}
            selectionColor={theme.colors.brand}
            style={[styles.field, error && styles.fieldError, !online && styles.fieldDisabled]}
          />
          <View style={styles.status}>
            {status === 'checking' && (
              <View style={styles.spinner}>
                <Spinner color={theme.colors.textSecondary} />
              </View>
            )}
            <Text
              variant="footnote"
              weight={tone ? 600 : undefined}
              color={tone ?? theme.colors.textSecondary}
              accessibilityRole={error ? 'alert' : undefined}
              style={styles.statusText}
            >
              {message}
            </Text>
          </View>
        </View>
        {suggestions.length > 0 && (
          <Animated.View
            entering={reduceMotion ? undefined : FadeIn.duration(theme.motion.base.ms)}
            role="group"
            aria-label={t('username.suggestions')}
            style={styles.suggestions}
          >
            <Text variant="callout" weight={600}>
              {t('username.tryThese')}
            </Text>
            <View style={styles.chips}>
              {suggestions.map((suggestion) => (
                <Button
                  key={suggestion}
                  variant="secondary"
                  size="S"
                  label={suggestion}
                  onPress={() => {
                    setName(suggestion);
                  }}
                />
              ))}
            </View>
          </Animated.View>
        )}
      </ScrollView>
      <View style={styles.pinned}>
        <Button
          label={t('username.save')}
          disabled={!canSave}
          reason={online ? t('username.saveReason') : undefined}
          loading={saving}
          onPress={() => {
            void save();
          }}
        />
      </View>
      {saveFailed && (
        <Toast
          kind="error"
          icon="alert"
          message={t('username.saveFailed')}
          onDismiss={() => {
            setSaveFailed(false);
          }}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  content: { gap: theme.space.xl, padding: theme.space.gutterPhone },
  identity: { flexDirection: 'row', alignItems: 'center', gap: theme.space.md },
  // At the accessibility sizes the name gets the whole width.
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  identityText: { flex: 1 },
  fieldBox: { gap: theme.space.xs },
  field: {
    ...theme.type.headline,
    minHeight: 56,
    paddingHorizontal: theme.space.lg,
    paddingVertical: theme.space.sm,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surfaceRaised,
    color: theme.colors.textPrimary,
  },
  fieldError: { borderWidth: 2, borderColor: theme.colors.error },
  fieldDisabled: { backgroundColor: theme.colors.surfaceSunken, color: theme.colors.textSecondary },
  status: { flexDirection: 'row', alignItems: 'center', gap: theme.space.xs },
  statusText: { flex: 1 },
  spinner: { width: 16, alignSelf: 'stretch' },
  suggestions: { gap: theme.space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm },
  pinned: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.gutterPhone,
    paddingBottom: rt.insets.bottom + theme.space.lg,
  },
}));
