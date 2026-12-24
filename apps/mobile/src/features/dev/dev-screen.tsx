import { endpoints } from '@repo/contracts';
import { themeNames } from '@repo/design-tokens';
import { onlineManager } from '@tanstack/react-query';
import * as Application from 'expo-application';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useMMKVString } from 'react-native-mmkv';
import { StyleSheet } from 'react-native-unistyles';

import { api, fakeArrivals, scenarios, setScenario } from '../../lib/api';
import { useOnline } from '../../lib/api/online';
import {
  cacheStore,
  clearPlayerData,
  clearQueries,
  keptStore,
  queryClient,
} from '../../lib/api/query-client';
import { env } from '../../lib/env';
import { flagDefaults, type FlagName } from '../../lib/flags/flags';
import { syncLanguage } from '../../lib/i18n';
import { deviceToday } from '../../lib/local-day';
import { supportedLanguages } from '../../lib/i18n/resolve-language';
import { reportError } from '../../lib/reporter';
import { storage } from '../../lib/storage';
import { timerSettingKey, timerSettings } from '../../lib/timer-setting';
import { saveProgress } from '../session/session-progress';
import { useFinished } from '../sync';
import { runHermesChecks, type CheckResult } from './checks';

/**
 * A quiz left after its first answer, for Today's "Pick up where you left off" (DS-04 2.2).
 * shortcut: no quiz saves its progress yet (only the Global Daily does); drop this once one does.
 */
async function leaveQuizMidway() {
  const quizId = 'quiz-periodic-table';
  const session = await api.call(endpoints.createSession, {
    body: { source: 'quiz', quizId, mode: 'relaxed' },
  });
  if (session.source === 'global_daily') return;
  const now = Date.now();
  // Open for 30 days: the fixture's expiresAt has passed, which would hide it.
  const expiresAt = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();
  queryClient.setQueryData(['session', 'quiz', quizId], { ...session, expiresAt });
  saveProgress({
    v: 1,
    sessionId: session.id,
    source: 'quiz',
    date: deviceToday(),
    startedAt: now,
    timer: 'standard',
    index: 1,
    phase: 'presenting',
    answers: [
      { questionId: session.set.questions[0]?.id ?? '', answer: null, elapsedMs: 0, pausedMs: 0 },
    ],
    openMs: 0,
    pausedMs: 0,
    savedAt: now,
  });
}

interface ChoiceProps {
  title: string;
  options: readonly { value: string | undefined; label: string }[];
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}

function Choice({ title, options, value, onChange }: ChoiceProps) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {title}
      </Text>
      <View style={styles.options}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.label}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => {
                onChange(option.value);
              }}
              style={[styles.option, selected && styles.optionSelected]}
            >
              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Action({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.option}>
      <Text style={styles.optionText}>{label}</Text>
    </Pressable>
  );
}

/** Signs in again after a change of identity or data source, so the menu shows who plays. */
const signIn = () => api.ensureGuest().catch(() => undefined);

const flagNames = Object.keys(flagDefaults) as FlagName[];

const countOf = (values: readonly string[]) => new Set(values).size;

/** The outbox and what reached the fake, to check one key per completion when the app is killed mid-send. */
function OutboxSync() {
  const { t } = useTranslation();
  const finished = useFinished();
  const kept = keptStore.getAllKeys().sort();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {t('dev.sync')}
      </Text>
      <Text style={styles.detail}>
        {kept.length > 0 ? t('dev.keptDates', { dates: kept.join(', ') }) : t('dev.noKept')}
      </Text>
      {finished.map(({ sessionId, sync, sending }) => {
        const arrivals = fakeArrivals(sessionId);
        return (
          <Text key={sessionId} selectable style={styles.detail}>
            {t('dev.outboxRecord', {
              sessionId,
              state: sending ? `${sync}, sending` : sync,
              arrivals: arrivals.length,
              keys: countOf(arrivals.map(({ key }) => key)),
              bodies: countOf(arrivals.map(({ bodyHash }) => bodyHash)),
              launches: countOf(arrivals.map(({ launchId }) => launchId)),
            })}
          </Text>
        );
      })}
    </View>
  );
}

/** The developer menu. Never reachable in production: see the route's layout. */
export function DevScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [theme, setTheme] = useMMKVString('theme', storage);
  const [language, setLanguage] = useMMKVString('language', storage);
  const [timer, setTimer] = useMMKVString(timerSettingKey, storage);
  const finished = useFinished();
  const online = useOnline();
  const [overridesJson, setOverridesJson] = useMMKVString('flagOverrides', storage);
  const [scenario] = useMMKVString('scenario', storage);
  const [playerId] = useMMKVString('playerId', cacheStore);
  const [results, setResults] = useState<CheckResult[]>();
  const [broken, setBroken] = useState(false);
  if (broken) throw new Error('Thrown from the developer menu');

  const overrides = JSON.parse(overridesJson ?? '{}') as Partial<Record<FlagName, boolean>>;
  const system = { value: undefined, label: t('dev.system') };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      {__DEV__ && (
        <Action
          label={t('dev.gallery')}
          onPress={() => {
            router.push('/dev/gallery');
          }}
        />
      )}
      <Choice
        title={t('dev.theme')}
        value={theme}
        onChange={setTheme}
        options={[
          system,
          ...themeNames.map((name) => ({ value: name, label: t(`dev.themes.${name}`) })),
        ]}
      />
      <Choice
        title={t('dev.timer')}
        value={timer}
        onChange={setTimer}
        options={[
          { value: undefined, label: t('dev.timerDefault') },
          ...timerSettings.map((value) => ({ value, label: value })),
        ]}
      />
      {/* shortcut: the result's "Play again for practice" button replaces this link (DLY-03). */}
      {finished
        .filter(({ source, date }) => source === 'global_daily' && date === deviceToday())
        .map(({ sessionId, date }) => (
          <Action
            key={sessionId}
            label={t('dev.replay', { date })}
            onPress={() => {
              router.push(`/play/${sessionId}?replay=1`);
            }}
          />
        ))}
      <Action
        label={t('dev.leaveQuiz')}
        onPress={() => {
          leaveQuizMidway().catch(reportError);
        }}
      />
      <Choice
        title={t('dev.language')}
        value={language}
        onChange={(value) => {
          setLanguage(value);
          syncLanguage();
        }}
        options={[
          system,
          ...supportedLanguages.map((code) => ({ value: code, label: t(`dev.languages.${code}`) })),
        ]}
      />
      {__DEV__ &&
        flagNames.map((name) => (
          <Choice
            key={name}
            title={t('dev.flagOverride', { name })}
            value={overrides[name] === undefined ? undefined : String(overrides[name])}
            onChange={(value) => {
              const next = {
                ...overrides,
                [name]: value === undefined ? undefined : value === 'true',
              };
              setOverridesJson(JSON.stringify(next));
            }}
            options={[
              { value: undefined, label: t('dev.flagStates.remote') },
              { value: 'true', label: t('dev.flagStates.on') },
              { value: 'false', label: t('dev.flagStates.off') },
            ]}
          />
        ))}

      {__DEV__ && (
        <>
          <Choice
            title={t('dev.dataSource')}
            value={scenario}
            onChange={(value) => {
              setScenario(value);
              void signIn();
            }}
            options={[
              { value: undefined, label: t('dev.realApi') },
              ...scenarios.map((name) => ({ value: name, label: t(`dev.scenarios.${name}`) })),
            ]}
          />
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>
              {t('dev.identity')}
            </Text>
            <Text selectable style={styles.detail}>
              {playerId === undefined ? t('dev.noPlayer') : t('dev.player', { playerId })}
            </Text>
            <View style={styles.options}>
              <Action
                label={t('dev.forgetSession')}
                onPress={() => void api.forget({ guest: false }).then(signIn, () => undefined)}
              />
              <Action
                label={t('dev.forgetGuest')}
                onPress={() =>
                  void api
                    .forget({ guest: true })
                    .then(clearPlayerData)
                    .then(signIn, () => undefined)
                }
              />
              <Action label={t('dev.clearCache')} onPress={clearQueries} />
              {/* A simulator has no airplane mode. */}
              <Action
                label={t(online ? 'dev.goOffline' : 'dev.goOnline')}
                onPress={() => {
                  onlineManager.setOnline(!online);
                }}
              />
            </View>
          </View>
          <OutboxSync />
        </>
      )}

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>
          {t('dev.build')}
        </Text>
        <Text style={styles.detail}>
          {t('dev.buildInfo', {
            appEnv: env.appEnv,
            version: Application.nativeApplicationVersion ?? '',
            apiUrl: env.apiUrl,
          })}
        </Text>
        <Text style={styles.detail}>{t('dev.today', { now: new Date() })}</Text>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>
          {t('dev.errors')}
        </Text>
        <View style={styles.options}>
          <Action
            label={t('dev.sendTestError')}
            onPress={() => {
              reportError(new Error('Test error from the developer menu'));
            }}
          />
          <Action
            label={t('dev.throwInRender')}
            onPress={() => {
              setBroken(true);
            }}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.heading}>
          {t('dev.checks')}
        </Text>
        <View style={styles.options}>
          <Action
            label={t('dev.runChecks')}
            onPress={() => void runHermesChecks().then(setResults)}
          />
        </View>
        {results && (
          <Text accessibilityLiveRegion="polite" style={styles.heading}>
            {t('dev.checksSummary', {
              passed: results.filter((result) => result.status === 'pass').length,
              total: results.length,
            })}
          </Text>
        )}
        {results?.map((result) => (
          <Text key={result.id} style={styles.detail}>
            {t('dev.checkResult', { ...result })}
          </Text>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create((theme) => ({
  root: { flex: 1, backgroundColor: theme.colors.bg },
  content: { gap: theme.space.xl, padding: theme.space.gutterPhone },
  section: { gap: theme.space.sm },
  heading: { ...theme.type.headline, color: theme.colors.textPrimary },
  detail: { ...theme.type.footnote, color: theme.colors.textSecondary },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.size.targetGap },
  option: {
    minHeight: theme.size.targetAndroid,
    justifyContent: 'center',
    paddingHorizontal: theme.space.lg,
    borderRadius: theme.radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surfaceSunken,
  },
  optionSelected: { backgroundColor: theme.colors.brand, borderColor: theme.colors.brand },
  optionText: { ...theme.type.callout, color: theme.colors.textPrimary },
  optionTextSelected: { color: theme.colors.brandContrast },
}));
