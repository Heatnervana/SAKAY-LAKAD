import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  routeCopy as copy,
  savedStamp,
} from '@/features/routes/presentation/route-copy';
import { strings } from '@/shared/strings';
import { Button, Screen, Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';
import { useLocalRead } from '@/shared/ui/use-local-read';

import { listSavedRoutes, removeSavedRoute } from '../data/snapshot-store';

export default function SavedScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state, reload } = useLocalRead(listSavedRoutes);
  const [removing, setRemoving] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  async function remove(id: string) {
    setRemoving(id);
    setFailed(null);
    try {
      await removeSavedRoute(id);
      reload();
    } catch {
      setFailed(id);
    } finally {
      setRemoving(null);
    }
  }

  return (
    <Screen>
      <Text variant="meta" tone="primary">
        {strings.savedTab}
      </Text>
      <Text variant="title" accessibilityRole="header">
        {strings.savedTitle}
      </Text>
      {state.status === 'loading' && (
        <Text accessibilityLiveRegion="polite">{copy.loading}</Text>
      )}
      {state.status === 'error' && (
        <View style={styles.card}>
          <Text role="alert">{copy.readError}</Text>
          <Button onPress={reload}>{copy.retry}</Button>
        </View>
      )}
      {state.status === 'ready' &&
        state.value.map((item) => (
          <View
            key={item.id}
            style={[
              styles.card,
              { borderColor: colors.divider, backgroundColor: colors.surface },
            ]}
          >
            {item.state === 'ready' ? (
              <>
                <Text variant="section" accessibilityRole="header">
                  {item.route.destination}
                </Text>
                <Text>
                  {copy.variants[item.route.variant]} ·{' '}
                  {copy.from(item.route.origin)}
                </Text>
                <Text variant="meta" tone="muted">
                  {savedStamp(item.savedAt, item.bytes)}
                </Text>
                <Button
                  onPress={() =>
                    router.push({
                      pathname: '/saved-routes/[routeId]',
                      params: { routeId: item.id },
                    })
                  }
                >
                  {copy.openCopy(item.route)}
                </Button>
              </>
            ) : (
              <>
                <Text variant="card" accessibilityRole="header">
                  {copy.damaged}
                </Text>
                <Text>{copy.damagedBody}</Text>
              </>
            )}
            {failed === item.id && <Text role="alert">{copy.removeError}</Text>}
            <Button
              secondary
              disabled={removing !== null}
              accessibilityLabel={
                item.state === 'ready'
                  ? copy.removeNamed(item.route)
                  : copy.remove
              }
              onPress={() => remove(item.id)}
            >
              {removing === item.id ? copy.removing : copy.remove}
            </Button>
          </View>
        ))}
      {state.status === 'ready' && state.value.length === 0 && (
        <View style={[styles.empty, { borderColor: colors.divider }]}>
          <Ionicons
            name="bookmark-outline"
            size={48}
            color={colors.primary}
            accessible={false}
            aria-hidden
          />
          <Text variant="section" accessibilityRole="header">
            {strings.savedEmptyTitle}
          </Text>
          <Text tone="muted">{strings.savedEmptyBody}</Text>
          <Button onPress={() => router.navigate('/')}>
            {strings.backToExplore}
          </Button>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { gap: 20, borderTopWidth: 1, paddingTop: 32 },
  card: { borderWidth: 1, borderRadius: 12, gap: 12, padding: 16 },
});
