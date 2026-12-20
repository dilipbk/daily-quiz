import { useQuery } from '@tanstack/react-query';
import { type NativeStackHeaderProps, useNavigation, useRouter } from 'expo-router';
import { type ReactNode, useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Avatar, Tappable, type TappablePreview } from '../../design-system/components';
import { profileQuery } from '../account';
import { StackHeader } from '../shell';
import { StreakHeader } from './streak-header';

/** Today's header buttons (§9.1, DS-13 1.5): the streak, then the avatar, which opens Profile. */
export function TodayHeaderRight() {
  const router = useRouter();
  const { data: profile } = useQuery(profileQuery());
  return (
    <TodayHeaderButtons
      streak={<StreakHeader />}
      username={profile?.username}
      onAvatar={() => {
        router.navigate('/profile');
      }}
    />
  );
}

export interface TodayHeaderButtonsProps {
  streak: ReactNode;
  username?: string;
  onAvatar: () => void;
  /** Gallery only: holds the avatar in a state. */
  avatarPreview?: TappablePreview;
}

/** What TodayHeaderRight draws, from its data alone: the gallery draws it too. */
export function TodayHeaderButtons({
  streak,
  username,
  onAvatar,
  avatarPreview,
}: TodayHeaderButtonsProps) {
  const { t } = useTranslation();
  const { colors } = useUnistyles().theme;
  return (
    <View style={styles.row}>
      {streak}
      {username !== undefined && (
        <Tappable
          label={t('tabs.profile')}
          onPress={onAvatar}
          ink={colors.textPrimary}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          preview={avatarPreview}
          style={styles.avatar}
        >
          <Avatar username={username} size={36} />
        </Tappable>
      )}
    </View>
  );
}

/**
 * Today's date line (§9.1). Android's header shows it under the title (DS-13 1.1), so the screen
 * hands it the date it shows; elsewhere it heads the content, and this returns it for that.
 */
export function useTodayDate(date: string) {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const line = t('today.date', { date: new Date(`${date}T12:00:00`) });
  const inHeader = Platform.OS === 'android';
  useLayoutEffect(() => {
    if (inHeader)
      navigation.setOptions({
        header: (props: NativeStackHeaderProps) => <StackHeader {...props} subtitle={line} />,
      });
  }, [navigation, inHeader, line]);
  return inHeader ? undefined : line;
}

const styles = StyleSheet.create((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.size.targetGap },
  avatar: { borderRadius: theme.radius.pill },
}));
