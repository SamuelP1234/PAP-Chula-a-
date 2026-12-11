export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  pill: 999,
} as const;

export const typography = {
  family: 'System',
  sizes: { caption: 12, body: 16, title: 20, heading: 28 },
  weights: { regular: '400', medium: '500', bold: '700' },
} as const;

export interface ThemeColors {
  background: string;
  surface: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  success: string;
  warning: string;
  danger: string;
  border: string;
}

/** Paleta provisória da baseline; contraste AA a validar em UX-008. */
export const lightColors: ThemeColors = {
  background: '#F7F8FA',
  surface: '#FFFFFF',
  text: '#14202B',
  textMuted: '#52606D',
  primary: '#0B6E4F',
  onPrimary: '#FFFFFF',
  success: '#1B7F4C',
  warning: '#A15C00',
  danger: '#B3261E',
  border: '#D9DEE5',
};

export const darkColors: ThemeColors = {
  background: '#0E151B',
  surface: '#16212A',
  text: '#F2F5F7',
  textMuted: '#A9B6C2',
  primary: '#4CC38A',
  onPrimary: '#06231A',
  success: '#4CC38A',
  warning: '#F2B54B',
  danger: '#FF8A80',
  border: '#2A3945',
};
