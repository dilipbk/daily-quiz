import { useQuery } from '@tanstack/react-query';
import { type NativeStackHeaderProps, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Avatar, Tappable } from '../../design-system/components';
import { profileQuery } from '../account';
import { StackHeader } from '../shell';
import { StreakHeader } from './streak-header';
import { useLocalDay } from './use-local-day';

/** Today's header buttons (§9.1, DS-13 1.5): the streak, then the avatar, which opens Profile. */
export function TodayHeaderRight() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useUnistyles().theme;
  const { data: profile } = useQuery(profileQuery());
  return (
    <View style={styles.row}>
      <StreakHeader />
      {profile && (
        <Tappable
          label={t('tabs.profile')}
          onPress={() => {
            router.navigate('/profile');
          }}
          ink={colors.textPrimary}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          style={styles.avatar}
        >
          <Avatar username={profile.username} size={36} />
        </Tappable>
      )}
    </View>
  );
}

/** Android's Today header: the title with the date under it (DS-13 1.1). */
export function TodayHeader(props: NativeStackHeaderProps) {
  const { t } = useTranslation();
  const { date } = useLocalDay();
  return (
    <StackHeader {...props} subtitle={t('today.date', { date: new Date(`${date}T12:00:00`) })} />
  );
}

const styles = StyleSheet.create((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.size.targetGap },
  avatar: { borderRadius: theme.radius.pill },
}));
