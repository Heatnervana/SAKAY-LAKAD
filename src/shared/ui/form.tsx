import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
  type ViewInstance,
} from 'react-native';

import { strings } from '@/shared/strings';

import { Button, Chip, Text, useReveal } from './primitives';
import { fonts, useTheme } from './theme';

// Set on the one field a problem link points at. The field scrolls to the
// top of the screen, takes focus and calls `onReached`, which clears it.
export type FieldTarget = { onReached: () => void };

function useTarget(target: FieldTarget | undefined, focus?: () => void) {
  const reveal = useReveal();
  const box = useRef<ViewInstance>(null);
  useEffect(() => {
    if (!target || !box.current) return;
    // Focus first: a browser scrolls a focused input only as far as its
    // bottom edge, and the reveal then brings the label to the top.
    focus?.();
    reveal(box.current);
    target.onReached();
  }, [target, focus, reveal]);
  return box;
}

// Phones read a control's help or problem as its hint. react-native-web drops
// the hint, so on the web the control points at the visible text instead,
// and a text input with a problem is marked invalid. React Native's types do
// not list these attributes, hence the untyped object.
function webDescription(
  hintId: string,
  hint: string | undefined,
  invalid = false,
): object {
  if (Platform.OS !== 'web') return {};
  return {
    'aria-describedby': hint ? hintId : undefined,
    'aria-invalid': invalid ? true : undefined,
  };
}

// Ties controls to help or a problem shown apart from them, such as a
// section's problem: give `id` to the Hint and spread `describe` on each
// control. Without text the controls are left undescribed.
export function useDescription(text: string | undefined) {
  const id = useId();
  return {
    id,
    describe: { accessibilityHint: text, ...webDescription(id, text) },
  };
}

// Help for a control, or the problem that replaces it. Also used on its own
// for a problem that belongs to a whole section.
export function Hint({
  help,
  error,
  target,
  nativeID,
}: {
  help?: string;
  error?: string;
  target?: FieldTarget;
  // Lets a control on the web name this text as its description.
  nativeID?: string;
}) {
  const { colors } = useTheme();
  const box = useTarget(target);
  if (error)
    return (
      <View ref={box} style={styles.error}>
        <Ionicons
          name="alert-circle-outline"
          size={20}
          color={colors.errorInk}
          accessible={false}
          aria-hidden
        />
        <Text
          nativeID={nativeID}
          variant="meta"
          role="alert"
          style={[styles.errorText, { color: colors.errorInk }]}
        >
          {error}
        </Text>
      </View>
    );
  return help ? (
    <Text nativeID={nativeID} variant="meta" tone="muted">
      {help}
    </Text>
  ) : null;
}

// A labeled text input. The error replaces the help text and is announced
// with the field. `accessibilityLabel` adds context a repeated label lacks.
export function Field({
  label,
  accessibilityLabel = label,
  value,
  onChange,
  help,
  error,
  optional = false,
  multiline = false,
  maxLength,
  inputMode = 'text',
  placeholder,
  target,
}: {
  label: string;
  accessibilityLabel?: string;
  value: string;
  onChange: (value: string) => void;
  help?: string;
  error?: string;
  optional?: boolean;
  multiline?: boolean;
  maxLength: number;
  inputMode?: 'text' | 'decimal' | 'numeric';
  placeholder?: string;
  target?: FieldTarget;
}) {
  const { colors } = useTheme();
  const input = useRef<TextInputInstance>(null);
  const focus = useCallback(() => input.current?.focus(), []);
  const box = useTarget(target, focus);
  const hintId = useId();
  const hint = error ?? help;
  return (
    <View ref={box} style={styles.field}>
      <Text variant="label">
        {label}
        {optional && (
          <Text variant="meta" tone="muted">
            {` (${strings.optional})`}
          </Text>
        )}
      </Text>
      <TextInput
        ref={input}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={hint}
        {...webDescription(hintId, hint, Boolean(error))}
        value={value}
        onChangeText={onChange}
        maxLength={maxLength}
        inputMode={inputMode}
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={[
          styles.input,
          multiline && styles.multiline,
          {
            color: colors.ink,
            backgroundColor: colors.surface,
            borderColor: error ? colors.errorInk : colors.controlBorder,
          },
        ]}
      />
      <Hint help={help} error={error} nativeID={hintId} />
    </View>
  );
}

// One choice from a short list. Each chip announces its group and its option,
// then the choice's help or problem.
export function Choice<Value extends string | number>({
  label,
  accessibilityLabel = label,
  options,
  value,
  onChange,
  help,
  error,
  target,
}: {
  label: string;
  accessibilityLabel?: string;
  options: readonly { value: Value; label: string }[];
  value: Value | null;
  onChange: (value: Value) => void;
  help?: string;
  error?: string;
  target?: FieldTarget;
}) {
  const chip = useRef<ViewInstance>(null);
  // Only the web moves keyboard focus to a button. On a phone the options
  // are brought into view and the screen reader keeps its place.
  const focus = useCallback(() => {
    if (Platform.OS === 'web') chip.current?.focus();
  }, []);
  const box = useTarget(target, focus);
  const { id: hintId, describe } = useDescription(error ?? help);
  const picked = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  return (
    <View ref={box} style={styles.field}>
      <Text variant="label">{label}</Text>
      <View style={styles.options}>
        {options.map((option, index) => (
          <Chip
            key={option.value}
            ref={index === picked ? chip : undefined}
            selected={option.value === value}
            accessibilityLabel={`${accessibilityLabel}: ${option.label}`}
            {...describe}
            onPress={() => onChange(option.value)}
          >
            {option.label}
          </Chip>
        ))}
      </View>
      <Hint help={help} error={error} nativeID={hintId} />
    </View>
  );
}

export function Checkbox({
  label,
  accessibilityLabel = label,
  checked,
  onChange,
}: {
  label: string;
  accessibilityLabel?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel}
      aria-checked={checked}
      onPress={() => onChange(!checked)}
      style={styles.checkbox}
    >
      <Ionicons
        name={checked ? 'checkbox' : 'square-outline'}
        size={24}
        color={checked ? colors.primary : colors.controlBorder}
        accessible={false}
        aria-hidden
      />
      <Text style={styles.errorText}>{label}</Text>
    </Pressable>
  );
}

// A removal that asks first, in place, because it cannot be undone.
export function ConfirmButton({
  label,
  accessibilityLabel = label,
  question,
  confirmLabel,
  cancelLabel,
  onConfirm,
  disabled = false,
}: {
  label: string;
  accessibilityLabel?: string;
  question: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <Button
        secondary
        disabled={disabled}
        accessibilityLabel={accessibilityLabel}
        onPress={() => setAsking(true)}
      >
        {label}
      </Button>
    );
  return (
    <View style={styles.field}>
      <Text role="alert">{question}</Text>
      <View style={styles.options}>
        <Button
          onPress={() => {
            setAsking(false);
            onConfirm();
          }}
        >
          {confirmLabel}
        </Button>
        <Button secondary onPress={() => setAsking(false)}>
          {cancelLabel}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  input: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: 8,
    fontFamily: fonts.body,
    fontSize: 16,
  },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  errorText: { flex: 1 },
  checkbox: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
