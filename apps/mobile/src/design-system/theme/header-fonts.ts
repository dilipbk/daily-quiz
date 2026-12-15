import { themes } from '@repo/design-tokens';

// The type scale is the same in every theme. The navigation theme's fonts don't reach native
// headers, so each Stack sets them.
const { headline, title1 } = themes.light.type;

export const headerFonts = {
  headerTitleStyle: { fontFamily: headline.fontFamily },
  headerLargeTitleStyle: { fontFamily: title1.fontFamily },
};
