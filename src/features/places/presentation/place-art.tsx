import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import type { PlaceKind } from '../domain/place';
import { Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';
import { strings } from '@/shared/strings';

const icons: Record<PlaceKind, ComponentProps<typeof Ionicons>['name']> = {
  restaurant: 'restaurant-outline',
  cafe: 'cafe-outline',
  beach: 'sunny-outline',
  resort: 'bed-outline',
  waterfall: 'water-outline',
  viewpoint: 'telescope-outline',
  attraction: 'business-outline',
};

// A labeled illustration stands in for photos until uploads exist. The compact
// tile is decoration beside a card’s text, so it carries no caption.
export function PlaceArt({
  category,
  compact = false,
}: {
  category: PlaceKind;
  compact?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        compact ? styles.tile : styles.art,
        { backgroundColor: colors.successGround },
      ]}
    >
      <View
        accessible={false}
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Ionicons
          name={icons[category]}
          size={compact ? 32 : 56}
          color={colors.primary}
        />
      </View>
      {!compact && (
        <Text variant="meta" tone="primary">
          {strings.noPhoto}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  art: {
    minHeight: 160,
    padding: 24,
    gap: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tile: {
    width: 72,
    height: 72,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
