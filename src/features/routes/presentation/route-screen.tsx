import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { saveRoute } from '@/features/saved/data/snapshot-store';
import { strings } from '@/shared/strings';
import { Button, Screen, Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';
import type { RouteSnapshot } from '@contracts/route-snapshot';

import { demoRoutes } from '../data/demo-routes';
import { Directions, DirectionsHeading } from './directions';
import { routeCopy as copy } from './route-copy';

export default function RouteScreen() {
  const { routeId } = useLocalSearchParams<{ routeId: string }>();
  const router = useRouter();
  const route = demoRoutes.find((item) => item.id === routeId);
  if (!route) {
    return (
      <Screen insetTop={false}>
        <Text variant="title" accessibilityRole="header">
          {copy.missing}
        </Text>
        <Button onPress={() => router.replace('/')}>
          {strings.backToExplore}
        </Button>
      </Screen>
    );
  }
  return <RoutePreview key={route.id} route={route} />;
}

function RoutePreview({ route }: { route: RouteSnapshot }) {
  const router = useRouter();
  const { colors } = useTheme();
  const [saveState, setSaveState] = useState<
    'idle' | 'saving' | 'saved' | 'full' | 'error'
  >('idle');
  const variants = demoRoutes.filter(
    (item) => item.placeId === route.placeId && item.origin === route.origin,
  );

  async function save() {
    setSaveState('saving');
    try {
      setSaveState(await saveRoute(route));
    } catch {
      setSaveState('error');
    }
  }

  const feedback = {
    idle: null,
    saving: null,
    saved: Platform.OS === 'web' ? copy.webSaved : copy.saved,
    full: copy.full,
    error: copy.saveError,
  }[saveState];
  const failed = saveState === 'error' || saveState === 'full';

  return (
    <Screen
      insetTop={false}
      footer={
        <>
          {feedback && (
            <Text
              style={{ color: failed ? colors.errorInk : colors.successInk }}
              variant="meta"
              accessibilityLiveRegion="polite"
              role={failed ? 'alert' : 'status'}
            >
              {feedback}
            </Text>
          )}
          {saveState === 'saved' || saveState === 'full' ? (
            <Button onPress={() => router.navigate('/saved')}>
              {copy.openSaved}
            </Button>
          ) : (
            <Button
              disabled={saveState === 'saving'}
              accessibilityState={{ busy: saveState === 'saving' }}
              onPress={save}
            >
              {saveState === 'saving' ? copy.saving : copy.save}
            </Button>
          )}
        </>
      }
    >
      <DirectionsHeading route={route} />
      {variants.length > 1 && (
        <View style={styles.variants}>
          {variants.map((item) => {
            const selected = item.id === route.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                disabled={saveState === 'saving'}
                onPress={() => {
                  if (!selected)
                    router.replace({
                      pathname: '/routes/[routeId]',
                      params: { routeId: item.id },
                    });
                }}
                style={({ pressed }) => [
                  styles.variant,
                  {
                    backgroundColor: selected ? colors.primary : colors.surface,
                    borderColor:
                      selected || pressed
                        ? colors.primary
                        : colors.controlBorder,
                  },
                ]}
              >
                <Text variant="meta" tone={selected ? 'onPrimary' : 'ink'}>
                  {copy.variants[item.variant]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <Directions route={route} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  variants: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  variant: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'center',
  },
});
