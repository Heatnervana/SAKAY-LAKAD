import Ionicons from '@expo/vector-icons/Ionicons';
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  type ComponentProps,
  type PropsWithChildren,
  type ReactNode,
} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  View,
  type ScrollViewInstance,
  type ViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fonts, useTheme } from './theme';

type TextProps = ComponentProps<typeof NativeText> & {
  variant?: 'title' | 'section' | 'card' | 'body' | 'meta' | 'label';
  tone?: 'ink' | 'muted' | 'primary' | 'onPrimary';
};

export function Text({
  variant = 'body',
  tone = 'ink',
  style,
  ...props
}: TextProps) {
  const { colors } = useTheme();
  return (
    <NativeText
      {...props}
      style={[typeStyles[variant], { color: colors[tone] }, style]}
    />
  );
}

// Scrolls the screen so a node inside it starts at the top of the view,
// below the same padding as the first item.
type Reveal = (node: ViewInstance) => void;
const RevealContext = createContext<Reveal>(() => {});
export const useReveal = () => useContext(RevealContext);

export function Screen({
  children,
  insetTop = true,
  footer,
}: PropsWithChildren<{ insetTop?: boolean; footer?: ReactNode }>) {
  const { colors } = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  const content = useRef<ViewInstance>(null);
  const reveal = useCallback((node: ViewInstance) => {
    if (content.current)
      node.measureLayout(content.current, (_left, top) =>
        scroll.current?.scrollTo({ y: top, animated: false }),
      );
  }, []);
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.ground }]}
      edges={insetTop ? ['top', 'left', 'right'] : ['left', 'right', 'bottom']}
    >
      {/* iOS does not resize the window for the keyboard; Android does. */}
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
        >
          <View ref={content} style={styles.content}>
            <RevealContext value={reveal}>{children}</RevealContext>
          </View>
        </ScrollView>
        {footer && (
          <View
            style={[
              styles.footer,
              { backgroundColor: colors.surface, borderColor: colors.divider },
            ]}
          >
            <View style={styles.footerContent}>{footer}</View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Button({
  children,
  style,
  disabled,
  accessibilityState,
  secondary = false,
  ...props
}: ComponentProps<typeof Pressable> & { secondary?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{
        ...accessibilityState,
        disabled: Boolean(disabled),
      }}
      disabled={disabled}
      style={(state) => [
        styles.button,
        {
          backgroundColor: disabled
            ? colors.disabledGround
            : secondary
              ? state.pressed
                ? colors.successGround
                : colors.surface
              : state.pressed
                ? colors.ink
                : colors.primary,
          borderWidth: secondary ? 1 : 0,
          borderColor: colors.controlBorder,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
    >
      {(state) =>
        typeof children === 'function' ? (
          children(state)
        ) : (
          <Text
            variant="label"
            style={{
              color: disabled
                ? colors.disabledInk
                : secondary
                  ? colors.primary
                  : state.pressed
                    ? colors.surface
                    : colors.onPrimary,
            }}
          >
            {children}
          </Text>
        )
      }
    </Pressable>
  );
}

// A bordered surface that groups related content.
export function Card({ style, ...props }: ComponentProps<typeof View>) {
  const { colors } = useTheme();
  return (
    <View
      {...props}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.divider },
        style,
      ]}
    />
  );
}

// A pill for picking one of a few named options. Native screen readers read
// `selected`; react-native-web drops accessibilityState, so the page gets
// aria-pressed, the toggle-button state browsers announce.
export function Chip({
  children,
  selected,
  ...props
}: Omit<ComponentProps<typeof Pressable>, 'children' | 'style'> & {
  children: string;
  selected: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      aria-pressed={selected}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          borderColor:
            pressed || selected ? colors.primary : colors.controlBorder,
        },
      ]}
    >
      <Text variant="meta" tone={selected ? 'onPrimary' : 'ink'}>
        {children}
      </Text>
    </Pressable>
  );
}

// An icon-only control. The label is what a screen reader announces.
export function IconButton({
  icon,
  accessibilityLabel,
  disabled,
  ...props
}: Omit<ComponentProps<typeof Pressable>, 'children' | 'style'> & {
  icon: ComponentProps<typeof Ionicons>['name'];
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      style={styles.iconButton}
    >
      <Ionicons
        name={icon}
        size={24}
        color={disabled ? colors.controlBorder : colors.primary}
        accessible={false}
        aria-hidden
      />
    </Pressable>
  );
}

const typeStyles = StyleSheet.create({
  title: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34 },
  section: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28 },
  card: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  meta: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.strong, fontSize: 16, lineHeight: 24 },
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 32,
  },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 24 },
  footer: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1 },
  footerContent: { width: '100%', maxWidth: 640, alignSelf: 'center', gap: 8 },
  button: {
    minHeight: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
  chip: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'center',
    borderRadius: 24,
    borderWidth: 1,
  },
  iconButton: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
