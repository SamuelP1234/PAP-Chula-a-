import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { radius, spacing } from '@chula/design-tokens';
import { passwordStrength } from '@chula/shared-validation';
import { useI18n } from '../providers/i18n';
import { useAppTheme } from '../providers/theme';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  testID,
}: ButtonProps): React.JSX.Element {
  const { colors } = useAppTheme();
  const isDisabled = disabled || loading;

  const backgroundColor =
    variant === 'primary'
      ? colors.primary
      : variant === 'danger'
        ? colors.danger
        : variant === 'secondary'
          ? colors.surface
          : 'transparent';
  const textColor =
    variant === 'primary' ? colors.onPrimary : variant === 'danger' ? '#FFFFFF' : colors.primary;
  const borderColor = variant === 'secondary' ? colors.border : 'transparent';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      testID={testID}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor,
          borderColor,
          opacity: isDisabled ? 0.55 : pressed ? 0.9 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.98 : 1 }],
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>
      )}
    </Pressable>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  placeholder?: string;
  error?: string;
  hint?: string;
  editable?: boolean;
  testID?: string;
}

export function TextField({
  label,
  value,
  onChangeText,
  secureTextEntry,
  keyboardType,
  autoCapitalize = 'sentences',
  autoComplete,
  textContentType,
  placeholder,
  error,
  hint,
  editable = true,
  testID,
}: TextFieldProps): React.JSX.Element {
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const showToggle = secureTextEntry === true;
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View style={showToggle ? styles.inputRow : undefined}>
        <TextInput
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry && !visible}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        textContentType={textContentType}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        editable={editable}
          style={[
            styles.input,
            showToggle ? styles.inputFlex : undefined,
            {
              color: colors.text,
              backgroundColor: colors.surface,
              borderColor: error ? colors.danger : focused ? colors.primary : colors.border,
            },
          ]}
        />
        {showToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? t('hidePassword') : t('showPassword')}
            testID={testID ? `${testID}-toggle` : undefined}
            onPress={() => setVisible((current) => !current)}
            style={[styles.toggleButton, { borderColor: colors.border, backgroundColor: colors.surface }]}
          >
            <Text style={[styles.toggleText, { color: colors.primary }]}>
              {visible ? t('hidePassword') : t('showPassword')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={[styles.helper, { color: colors.danger }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.helper, { color: colors.textMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** Indicador visual de força (0 fraca … 3 forte), alimentado por passwordStrength(). */
export function PasswordStrength({
  password,
  labels,
}: {
  password: string;
  labels: [string, string, string, string];
}): React.JSX.Element {
  const { colors } = useAppTheme();
  const score = passwordStrength(password);
  const activeColor =
    score === 0 ? colors.danger : score === 1 ? colors.warning : colors.success;
  return (
    <View style={styles.strengthWrap} accessible accessibilityLabel={`${labels[score]}`}>
      <View style={styles.strengthBars}>
        {[0, 1, 2, 3].map((index) => (
          <View
            key={index}
            style={[
              styles.strengthBar,
              { backgroundColor: index <= score ? activeColor : colors.border },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.strengthLabel, { color: colors.textMuted }]}>{labels[score]}</Text>
    </View>
  );
}

interface BannerProps {
  kind: 'info' | 'error' | 'success';
  children: ReactNode;
}

export function Banner({ kind, children }: BannerProps): React.JSX.Element {
  const { colors } = useAppTheme();
  const accent =
    kind === 'error' ? colors.danger : kind === 'success' ? colors.success : colors.primary;
  return (
    <View
      style={[styles.banner, { borderColor: accent, backgroundColor: `${accent}14` }]}
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.bannerText, { color: colors.text }]}>{children}</Text>
    </View>
  );
}

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }): React.JSX.Element {
  const { colors } = useAppTheme();
  return <Text style={[styles.sectionTitle, { color: colors.text }]}>{children}</Text>;
}

export function MutedText({ children }: { children: ReactNode }): React.JSX.Element {
  const { colors } = useAppTheme();
  return <Text style={[styles.muted, { color: colors.textMuted }]}>{children}</Text>;
}

export function StatusChip({ ok, label }: { ok: boolean; label: string }): React.JSX.Element {
  const { colors } = useAppTheme();
  const color = ok ? colors.success : colors.danger;
  return (
    <View style={[styles.chip, { borderColor: color, backgroundColor: `${color}14` }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.chipText, { color: colors.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
  field: { gap: spacing.xs, marginBottom: spacing.md },
  label: { fontSize: 14, fontWeight: '600' },
  input: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 16,
  },
  helper: { fontSize: 13, lineHeight: 18 },
  inputRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'stretch' },
  inputFlex: { flex: 1 },
  toggleButton: {
    minHeight: 50,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  toggleText: { fontSize: 13, fontWeight: '700' },
  strengthWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  strengthBars: { flexDirection: 'row', gap: 4, flex: 1 },
  strengthBar: { height: 6, flex: 1, borderRadius: radius.pill },
  strengthLabel: { fontSize: 13, fontWeight: '600' },
  banner: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginVertical: spacing.md,
  },
  bannerText: { fontSize: 14, lineHeight: 21 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginBottom: spacing.sm },
  muted: { fontSize: 14, lineHeight: 21 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontSize: 13, fontWeight: '600' },
});
