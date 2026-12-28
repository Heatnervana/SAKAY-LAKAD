import { useLocalSearchParams, useRouter } from 'expo-router';

import { demoPlaces } from '../data/demo-places';
import { PlaceDetails } from './place-details';
import { demoRoutes } from '@/features/routes/data/demo-routes';
import { representativeRoute } from '@/features/routes/domain/representative-route';
import { routeCopy as copy } from '@/features/routes/presentation/route-copy';
import { strings } from '@/shared/strings';
import { Button, Screen, Text } from '@/shared/ui/primitives';

export default function PlaceScreen() {
  const { placeId } = useLocalSearchParams<{ placeId: string }>();
  const router = useRouter();
  const place = demoPlaces.find((item) => item.id === placeId);
  const routes = demoRoutes.filter((route) => route.placeId === placeId);
  const route = representativeRoute(routes);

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
    <Screen
      insetTop={false}
      footer={
        route && (
          <Button
            onPress={() =>
              router.push({
                pathname: '/routes/[routeId]',
                params: { routeId: route.id },
              })
            }
          >
            {copy.gettingThere}
          </Button>
        )
      }
    >
      <PlaceDetails place={place} routes={routes} />
      <Button secondary={Boolean(route)} onPress={() => router.replace('/')}>
        {strings.backToExplore}
      </Button>
    </Screen>
  );
}
