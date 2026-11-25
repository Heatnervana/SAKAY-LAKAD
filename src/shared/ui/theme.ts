import { useColorScheme } from 'react-native';

export const palettes = {
  light: {
    ground: '#F2F6F3',
    surface: '#FFFFFF',
    ink: '#10262D',
    muted: '#5A6E72',
    primary: '#0B6B5F',
    onPrimary: '#FFFFFF',
    divider: '#D5E0DA',
    controlBorder: '#6C827B',
    offerInk: '#9A4F00',
    offerGround: '#FFF1D6',
    successInk: '#176046',
    successGround: '#E6F3EC',
    errorInk: '#A3262C',
    errorGround: '#FCECEF',
    disabledInk: '#52666A',
    disabledGround: '#E4EBE6',
  },
  dark: {
    ground: '#0D1C1E',
    surface: '#15282B',
    ink: '#E8F2ED',
    muted: '#AAC2BC',
    primary: '#65D6BD',
    onPrimary: '#0D1C1E',
    divider: '#354F4C',
    controlBorder: '#68857F',
    offerInk: '#FFD08A',
    offerGround: '#382914',
    successInk: '#90DDB6',
    successGround: '#15362A',
    errorInk: '#FFB4B9',
    errorGround: '#3B1D24',
    disabledInk: '#AAC2BC',
    disabledGround: '#243B3C',
  },
} as const;

export const fonts = {
  heading: 'SpaceGrotesk_600SemiBold',
  body: 'Inter_400Regular',
  strong: 'Inter_600SemiBold',
} as const;

export function useTheme() {
  const isDark = useColorScheme() === 'dark';
  return { colors: palettes[isDark ? 'dark' : 'light'], isDark };
}
