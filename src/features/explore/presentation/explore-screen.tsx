import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { contributionCopy } from '@/features/contributions/presentation/contribution-copy';
import { demoPlaces } from '@/features/places/data/demo-places';
import {
  filterPlaces,
  placeKinds,
  type PlaceCategory,
} from '@/features/places/domain/place';
import { PlaceArt } from '@/features/places/presentation/place-art';
import { demoRoutes } from '@/features/routes/data/demo-routes';
import { describeRouteCard } from '@/features/routes/presentation/route-card';
import { routeCopy } from '@/features/routes/presentation/route-copy';
import { strings } from '@/shared/strings';
import { Button, Chip, IconButton, Screen, Text } from '@/shared/ui/primitives';
import { fonts, useTheme } from '@/shared/ui/theme';

const categories: PlaceCategory[] = ['all', ...placeKinds];

export default function ExploreScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PlaceCategory>('all');
  const places = filterPlaces(demoPlaces, query, category);

  return (
    <Screen>
      <View style={styles.brandRow}>
        <View style={styles.brandBlock}>
          <View style={styles.brand}>
            <Ionicons
              name="footsteps-outline"
              size={20}
              color={colors.primary}
              accessible={false}
              aria-hidden
            />
            <Text variant="card" tone="primary">
              {strings.app}
            </Text>
          </View>
          <Text variant="meta" tone="muted">
            {strings.demo}
          </Text>
        </View>
        <Button secondary onPress={() => router.push('/contributions')}>
          {contributionCopy.listYourPlace}
        </Button>
      </View>
      <View style={styles.heading}>
        <Text variant="title" accessibilityRole="header">
          {strings.exploreTitle}
        </Text>
        <Text tone="muted">{strings.exploreSubtitle}</Text>
      </View>
      <View
        style={[
          styles.search,
          {
            backgroundColor: colors.surface,
            borderColor: colors.controlBorder,
          },
        ]}
      >
        <Ionicons
          name="search-outline"
          size={22}
          color={colors.muted}
          accessible={false}
          aria-hidden
        />
        <TextInput
          accessibilityLabel={strings.searchLabel}
          placeholder={strings.searchPlaceholder}
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          style={[styles.input, { color: colors.ink }]}
          autoCorrect={false}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <IconButton
            icon="close-circle-outline"
            accessibilityLabel={strings.clearSearch}
            onPress={() => setQuery('')}
          />
        )}
      </View>
      <View style={styles.filters}>
        {categories.map((value) => (
          <Chip
            key={value}
            selected={category === value}
            onPress={() => setCategory(value)}
          >
            {strings.categories[value]}
          </Chip>
        ))}
      </View>
      <View style={styles.heading}>
        <Text variant="section" accessibilityRole="header">
          {strings.placesTitle}
        </Text>
        <Text variant="meta" tone="muted">
          {strings.demoNotice}
        </Text>
      </View>
      {places.length === 0 ? (
        <View style={styles.empty} accessibilityLiveRegion="polite">
          <Text variant="card">{strings.noResultsTitle}</Text>
          <Text tone="muted">{strings.noResultsBody}</Text>
          <Button
            onPress={() => {
              setQuery('');
              setCategory('all');
            }}
          >
            {strings.resetSearch}
          </Button>
        </View>
      ) : (
        places.map((place) => {
          const trip = describeRouteCard(
            demoRoutes.filter((route) => route.placeId === place.id),
          );
          return (
            <Pressable
              key={place.id}
              accessibilityRole="button"
              accessibilityLabel={[
                strings.openPlace(place.name),
                ...(trip
                  ? [
                      [trip.origin, ...trip.basis].join(', '),
                      trip.stats.join(', '),
                    ]
                  : [routeCopy.noRouteShort]),
              ]
                .map((sentence) => `${sentence}.`)
                .join(' ')}
              onPress={() =>
                router.push({
                  pathname: '/places/[placeId]',
                  params: { placeId: place.id },
                })
              }
              style={({ pressed }) => [
                styles.place,
                {
                  backgroundColor: colors.surface,
                  borderColor: pressed ? colors.primary : colors.divider,
                },
              ]}
            >
              <PlaceArt category={place.category} compact />
              <View style={styles.cardBody}>
                <Text variant="meta" tone="primary">
                  {strings.categories[place.category]}
                </Text>
                <Text variant="card">{place.name}</Text>
                <Text variant="meta" tone="muted">
                  {place.area}
                </Text>
                {trip ? (
                  <>
                    <Text variant="meta">{trip.origin}</Text>
                    <Text variant="meta" tone="muted">
                      {trip.basis.join(' · ')}
                    </Text>
                    <Text variant="label">{trip.stats.join(' · ')}</Text>
                  </>
                ) : (
                  <Text variant="meta" tone="muted">
                    {routeCopy.noRouteShort}
                  </Text>
                )}
              </View>
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  brandRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandBlock: { gap: 4 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { gap: 8 },
  search: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    borderWidth: 1,
    borderRadius: 8,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 54,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontFamily: fonts.body,
    fontSize: 16,
  },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  place: {
    flexDirection: 'row',
    gap: 16,
    padding: 16,
    borderWidth: 1,
    borderRadius: 12,
  },
  cardBody: { flex: 1, minWidth: 0, gap: 4 },
  empty: { gap: 16, paddingVertical: 24 },
});
