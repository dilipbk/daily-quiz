import { themeNames } from '@repo/design-tokens';
import * as Application from 'expo-application';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useMMKVString } from 'react-native-mmkv';
import { StyleSheet } from 'react-native-unistyles';

import { env } from '../../lib/env';
import { flagDefaults, type FlagName } from '../../lib/flags/flags';
import { syncLanguage } from '../../lib/i18n';
import { supportedLanguages } from '../../lib/i18n/resolve-language';
import { reportError } from '../../lib/reporter';
import { storage } from '../../lib/storage';
import { runHermesChecks, type CheckResult } from './checks';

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

const flagNames = Object.keys(flagDefaults) as FlagName[];

/** The developer menu. Never reachable in production: see the route's layout. */
export function DevScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [theme, setTheme] = useMMKVString('theme', storage);
  const [language, setLanguage] = useMMKVString('language', storage);
  const [overridesJson, setOverridesJson] = useMMKVString('flagOverrides', storage);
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
