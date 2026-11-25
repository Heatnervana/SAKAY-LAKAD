import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import type { DemoPlace } from '../domain/place';
import { Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';
import { strings } from '@/shared/strings';

export function PlaceArt({ category }: { category: DemoPlace['category'] }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.art, { backgroundColor: colors.successGround }]}>
      <View
        accessible={false}
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Ionicons
          name={category === 'waterfall' ? 'water-outline' : 'sunny-outline'}
          size={56}
          color={colors.primary}
        />
      </View>
      <Text variant="meta" tone="primary">
        {strings.noPhoto}
      </Text>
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
});
