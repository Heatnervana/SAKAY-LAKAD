import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { demoPlaces } from '../data/demo-places';
import { PlaceArt } from './place-art';
import { demoRoutes } from '@/features/routes/data/demo-routes';
import {
  formatFare,
  routeCopy as copy,
} from '@/features/routes/presentation/route-copy';
import { strings } from '@/shared/strings';
import { Button, Screen, Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';

export default function PlaceScreen() {
  const { placeId } = useLocalSearchParams<{ placeId: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const place = demoPlaces.find((item) => item.id === placeId);
  const routes = demoRoutes.filter((route) => route.placeId === placeId);
  const firstRoute = routes[0];

  if (!place)
    return (
      <Screen insetTop={false}>
        <Text variant="title" accessibilityRole="header">
          {strings.missingPlaceTitle}
        </Text>
        <Text>{strings.missingPlaceBody}</Text>
        <Button onPress={() => router.replace('/')}>
          {strings.backToExplore}
        </Button>
      </Screen>
    );

  return (
    <Screen insetTop={false}>
      <Text variant="meta" tone="primary">
        {strings.demo}
      </Text>
      <PlaceArt category={place.category} />
      <View style={styles.section}>
        <Text variant="title" accessibilityRole="header">
          {place.name}
        </Text>
        <Text tone="muted">{place.area}</Text>
      </View>
      <Text variant="meta" tone="muted">
        {strings.demoNotice}
      </Text>
      <View style={styles.section}>
        <Text variant="section" accessibilityRole="header">
          {strings.placeTitle}
        </Text>
        <Text>{place.description}</Text>
      </View>
      <View style={[styles.notice, { borderColor: colors.divider }]}>
        {firstRoute ? (
          <>
            <Text variant="section" accessibilityRole="header">
              {copy.available}
            </Text>
            <Text>{copy.from(firstRoute.origin)}</Text>
            <Text tone="muted">
              {routes.map((route) => copy.variants[route.variant]).join(' · ')}
            </Text>
            <Text variant="meta" tone="muted">
              {copy.entrance(
                firstRoute.entranceCentavos === null
                  ? copy.unknown
                  : formatFare(firstRoute.entranceCentavos),
              )}
            </Text>
            <Button
              onPress={() =>
                router.push({
                  pathname: '/routes/[routeId]',
                  params: { routeId: firstRoute.id },
                })
              }
            >
              {copy.gettingThere}
            </Button>
          </>
        ) : (
          <Text tone="muted">{copy.noRoute}</Text>
        )}
      </View>
      <Button
        secondary={Boolean(firstRoute)}
        onPress={() => router.replace('/')}
      >
        {strings.backToExplore}
      </Button>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  notice: { gap: 8, borderTopWidth: 1, paddingTop: 24 },
});
