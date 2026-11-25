import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { demoPlaces } from '@/features/places/data/demo-places';
import {
  filterPlaces,
  type PlaceCategory,
} from '@/features/places/domain/place';
import { PlaceArt } from '@/features/places/presentation/place-art';
import { strings } from '@/shared/strings';
import { Button, Screen, Text } from '@/shared/ui/primitives';
import { fonts, useTheme } from '@/shared/ui/theme';

const categories: PlaceCategory[] = ['all', 'waterfall', 'beach'];

export default function ExploreScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PlaceCategory>('all');
  const places = filterPlaces(demoPlaces, query, category);

  return (
    <Screen>
      <View style={styles.brandRow}>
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
          <Pressable
            onPress={() => setQuery('')}
            accessibilityRole="button"
            accessibilityLabel={strings.clearSearch}
            style={styles.clear}
          >
            <Ionicons
              name="close-circle-outline"
              size={24}
              color={colors.primary}
              accessible={false}
              aria-hidden
            />
          </Pressable>
        )}
      </View>
      <View style={styles.filters}>
        {categories.map((value) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityState={{ selected: category === value }}
            onPress={() => setCategory(value)}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor:
                  category === value ? colors.primary : colors.surface,
                borderColor:
                  pressed || category === value
                    ? colors.primary
                    : colors.controlBorder,
              },
            ]}
          >
            <Text
              variant="meta"
              tone={category === value ? 'onPrimary' : 'ink'}
            >
              {strings.categories[value]}
            </Text>
          </Pressable>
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
        places.map((place) => (
          <Pressable
            key={place.id}
            accessibilityRole="button"
            accessibilityLabel={strings.openPlace(place.name)}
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
            <PlaceArt category={place.category} />
            <View style={styles.cardBody}>
              <View style={styles.cardHeading}>
                <View style={styles.cardTitle}>
                  <Text variant="meta" tone="primary">
                    {strings.categories[place.category]}
                  </Text>
                  <Text variant="card">{place.name}</Text>
                </View>
                <Ionicons
                  name="arrow-forward"
                  size={24}
                  color={colors.primary}
                  accessible={false}
                  aria-hidden
                />
              </View>
              <Text variant="meta" tone="muted">
                {place.area}
              </Text>
            </View>
          </Pressable>
        ))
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
  clear: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'center',
    borderRadius: 24,
    borderWidth: 1,
  },
  place: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  cardBody: { padding: 16, gap: 8 },
  cardHeading: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  cardTitle: { flex: 1, gap: 4 },
  empty: { gap: 16, paddingVertical: 24 },
});
