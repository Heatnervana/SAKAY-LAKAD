import { StyleSheet, View } from 'react-native';

import type { DemoPlace, PlacePrice } from '../domain/place';
import { PlaceArt } from './place-art';
import { representativeRoute } from '@/features/routes/domain/representative-route';
import { TripOverview } from '@/features/routes/presentation/directions';
import {
  formatFare,
  routeCopy as copy,
} from '@/features/routes/presentation/route-copy';
import { strings } from '@/shared/strings';
import { Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';
import type { RouteSnapshot } from '@contracts/route-snapshot';

function priceLine(price: PlacePrice) {
  const amount =
    price.centavos === null
      ? copy.unknown
      : price.centavos === 0
        ? copy.free
        : `${formatFare(price.centavos)} ${strings.priceBasis[price.basis]}`;
  const line = strings.price(price.label, amount);
  return price.optional ? strings.optionalPrice(line) : line;
}

// The body of a place page. `status` and `notice` say where the content comes
// from: a bundled sample by default, or a contributor’s unpublished draft.
export function PlaceDetails({
  place,
  routes,
  status = strings.demo,
  notice = strings.demoNotice,
}: {
  place: DemoPlace;
  routes: readonly RouteSnapshot[];
  status?: string;
  notice?: string;
}) {
  const { colors } = useTheme();
  const route = representativeRoute(routes);
  const otherVariants = route
    ? routes.filter(
        (item) => item.id !== route.id && item.origin === route.origin,
      )
    : [];

  return (
    <>
      <PlaceArt category={place.category} />
      <View style={styles.section}>
        <Text variant="meta" tone="primary">
          {strings.categories[place.category]} · {status}
        </Text>
        <Text variant="title" accessibilityRole="header">
          {place.name}
        </Text>
        <Text tone="muted">{place.area}</Text>
        <Text variant="meta" tone="muted">
          {place.hours ? strings.hours(place.hours) : strings.hoursUnknown}
        </Text>
      </View>
      <Text variant="meta" tone="muted">
        {notice}
      </Text>
      <View style={styles.section}>
        <Text variant="section" accessibilityRole="header">
          {strings.placeTitle}
        </Text>
        <Text>{place.description}</Text>
      </View>
      {route ? (
        <View style={styles.section}>
          <TripOverview
            route={route}
            heading={copy.tripTitle}
            identity={copy.routeIdentity(
              copy.variants[route.variant],
              copy.from(route.origin),
            )}
            showEntrance={false}
          />
          {otherVariants.length > 0 && (
            <Text variant="meta" tone="muted">
              {copy.alsoDocumented(
                otherVariants
                  .map((item) => copy.variants[item.variant])
                  .join(' · '),
              )}
            </Text>
          )}
        </View>
      ) : (
        <View style={[styles.notice, { borderColor: colors.divider }]}>
          <Text tone="muted">{copy.noRoute}</Text>
        </View>
      )}
      <View style={styles.section}>
        <Text variant="section" accessibilityRole="header">
          {strings.pricesTitle}
        </Text>
        {place.prices.length === 0 ? (
          <Text tone="muted">{strings.noPrices}</Text>
        ) : (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.divider },
            ]}
          >
            {place.prices.map((price, index) => (
              <Text
                key={`${price.kind}-${price.label}`}
                style={[
                  styles.row,
                  index > 0 && {
                    borderTopWidth: 1,
                    borderColor: colors.divider,
                  },
                ]}
              >
                {priceLine(price)}
              </Text>
            ))}
          </View>
        )}
      </View>
      {place.offers.length > 0 && (
        <View style={styles.section}>
          <Text variant="section" accessibilityRole="header">
            {strings.offersTitle}
          </Text>
          {place.offers.map((offer) => (
            <View
              key={offer.title}
              style={[styles.offer, { backgroundColor: colors.offerGround }]}
            >
              <Text variant="card" style={{ color: colors.offerInk }}>
                {offer.title}
              </Text>
              <Text style={{ color: colors.offerInk }}>
                {offer.description}
              </Text>
            </View>
          ))}
          <Text variant="meta" tone="muted">
            {strings.offersNote}
          </Text>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  notice: { gap: 8, borderTopWidth: 1, paddingTop: 24 },
  card: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 16 },
  row: { paddingVertical: 12 },
  offer: { borderRadius: 12, padding: 16, gap: 4 },
});
