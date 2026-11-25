import type { ComponentProps, PropsWithChildren, ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  View,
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

export function Screen({
  children,
  insetTop = true,
  footer,
}: PropsWithChildren<{ insetTop?: boolean; footer?: ReactNode }>) {
  const { colors } = useTheme();
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.ground }]}
      edges={insetTop ? ['top', 'left', 'right'] : ['left', 'right', 'bottom']}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
      >
        <View style={styles.content}>{children}</View>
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
});
