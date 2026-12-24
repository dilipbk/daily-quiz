import { primitiveColor, type TodayColors } from '@repo/design-tokens';

/** The colour value for a colour name in `todayArt`, in today's colours. */
export function artColor(name: string, today: TodayColors): string {
  if (name === 'none' || name === 'currentColor') return name;
  if (!name.startsWith('today.')) return primitiveColor(name);
  const color = today[name.slice('today.'.length) as keyof TodayColors] as string | undefined;
  if (!color) throw new Error(`${name} is not one of Today's colours`);
  return color;
}
