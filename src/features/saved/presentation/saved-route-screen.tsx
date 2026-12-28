import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Platform } from 'react-native';

import {
  Directions,
  DirectionsHeading,
} from '@/features/routes/presentation/directions';
import {
  routeCopy as copy,
  savedStamp,
} from '@/features/routes/presentation/route-copy';
import { Button, Screen, Text } from '@/shared/ui/primitives';
import { useLocalRead } from '@/shared/ui/use-local-read';

import { readSavedRoute } from '../data/snapshot-store';

export default function SavedRouteScreen() {
  const { routeId } = useLocalSearchParams<{ routeId: string }>();
  return <SavedRoute key={routeId} id={routeId} />;
}

function SavedRoute({ id }: { id: string }) {
  const router = useRouter();
  const read = useCallback(() => readSavedRoute(id), [id]);
  const { state, reload } = useLocalRead(read);
  if (state.status === 'loading') {
    return (
      <Screen insetTop={false}>
        <Text accessibilityLiveRegion="polite">{copy.loading}</Text>
      </Screen>
    );
  }
  if (state.status === 'error') {
    return (
      <Screen insetTop={false}>
        <Text role="alert">{copy.readError}</Text>
        <Button onPress={reload}>{copy.retry}</Button>
      </Screen>
    );
  }
  const entry = state.value;
  if (!entry || entry.state === 'damaged') {
    return (
      <Screen insetTop={false}>
        <Text variant="title" accessibilityRole="header">
          {copy.missing}
        </Text>
        <Text>{entry ? copy.damagedBody : copy.missingBody}</Text>
        <Button onPress={() => router.navigate('/saved')}>
          {copy.openSaved}
        </Button>
      </Screen>
    );
  }
  return (
    <Screen insetTop={false}>
      <Text variant="label" tone="primary">
        {copy.savedCopy}
      </Text>
      <DirectionsHeading route={entry.route} />
      <Text variant="meta" tone="muted">
        {savedStamp(entry.savedAt, entry.bytes)}
      </Text>
      {Platform.OS === 'web' && (
        <Text variant="meta" tone="muted">
          {copy.webCopy}
        </Text>
      )}
      <Directions route={entry.route} />
    </Screen>
  );
}
