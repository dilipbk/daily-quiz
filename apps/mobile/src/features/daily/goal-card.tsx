import { DEFAULT_GAME_RULES } from '@repo/game-rules';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { GoalRing, ModuleCard } from '../../design-system/components';
import { useOnline } from '../../lib/api/online';
import { progressQuery } from '../session';
import { pickGoal, sendPendingGoal, usePendingGoal } from './goal';
import { GoalPicker } from './goal-picker';

// shortcut: the targets are the shipped game rules; read /config's tunables once the app has them (FE-07).
const targets = DEFAULT_GAME_RULES.dailyGoal;

/** Today's XP against the daily goal, and the way to change it (XP-03, DS-04 board 6). */
export function GoalCard() {
  const { t } = useTranslation();
  const { data } = useQuery(progressQuery());
  const pending = usePendingGoal();
  const online = useOnline();
  const [picking, setPicking] = useState(false);
  useEffect(() => {
    if (online) void sendPendingGoal();
  }, [online]);
  if (!data) return null;
  const tier = pending ?? data.dailyGoal.tier;
  const goal = pending ? targets[pending] : data.dailyGoal.target;
  const done = data.xp.today;
  const met = done >= goal;
  return (
    <>
      <ModuleCard
        title={t('today.goal.title')}
        meta={t(met ? 'today.goal.metMeta' : 'today.goal.meta', { done, goal })}
        label={t(met ? 'today.goal.metLabel' : 'today.goal.label', { done, goal })}
        art={<GoalRing done={done} goal={goal} />}
        trailing="chevron"
        onPress={() => {
          setPicking(true);
        }}
      />
      <GoalPicker
        visible={picking}
        tier={tier}
        targets={targets}
        onPick={(choice) => {
          setPicking(false);
          if (choice !== tier) pickGoal(choice);
        }}
        onClose={() => {
          setPicking(false);
        }}
      />
    </>
  );
}
