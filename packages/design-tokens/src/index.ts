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

/**
 * Paleta neutra moderna (DEC-047, pedido do utilizador em 14/12/2026):
 * cinzentos slate + azul claro como primário. Contraste AA a validar em UX-008.
 */
export const lightColors: ThemeColors = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  textMuted: '#64748B',
  primary: '#2563EB',
  onPrimary: '#FFFFFF',
  success: '#15803D',
  warning: '#B45309',
  danger: '#DC2626',
  border: '#E2E8F0',
};

export const darkColors: ThemeColors = {
  background: '#0B1220',
  surface: '#111C30',
  text: '#E2E8F0',
  textMuted: '#94A3B8',
  primary: '#60A5FA',
  onPrimary: '#0B1220',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F87171',
  border: '#1E293B',
};
