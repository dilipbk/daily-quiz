import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Avatar, Tappable } from '../../design-system/components';
import { profileQuery } from './queries';
import { StreakHeader } from './streak-header';

/** The avatar: a way to Profile (§9.1 item 1, PRF-05). */
function ProfileButton() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme } = useUnistyles();
  const { data } = useQuery(profileQuery());
  if (!data) return null;
  return (
    <Tappable
      label={t('tabs.profile')}
      ink={theme.colors.textPrimary}
      hug
      style={styles.target}
      onPress={() => {
        router.navigate('/profile');
      }}
    >
      <Avatar username={data.username} size={36} />
    </Tappable>
  );
}

/** Today's header items: the streak, then the avatar (ADR 0115). */
export function TodayHeader() {
  return (
    <View style={styles.row}>
      <StreakHeader />
      <ProfileButton />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space.xs },
  target: {
    minWidth: theme.size.targetBranded,
    minHeight: theme.size.targetBranded,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
