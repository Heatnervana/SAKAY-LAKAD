import { fonts, useTheme } from './theme';

// The header every stack shares, so a nested stack looks like the root one.
export function useHeaderOptions() {
  const { colors } = useTheme();
  return {
    contentStyle: { backgroundColor: colors.ground },
    headerStyle: { backgroundColor: colors.ground },
    headerTintColor: colors.ink,
    headerTitleStyle: { fontFamily: fonts.heading },
    headerShadowVisible: false,
  };
}
