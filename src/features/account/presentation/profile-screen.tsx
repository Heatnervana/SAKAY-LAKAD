import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { contributionCopy } from '@/features/contributions/presentation/contribution-copy';
import { strings } from '@/shared/strings';
import { Button, Card, Screen, Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Screen>
      <Text variant="meta" tone="primary">
        {strings.profileTab}
      </Text>
      <Text variant="title" accessibilityRole="header">
        {strings.profileTitle}
      </Text>
      <View
        style={[
          styles.guest,
          { backgroundColor: colors.surface, borderColor: colors.divider },
        ]}
      >
        <Ionicons
          name="person-circle-outline"
          size={48}
          color={colors.primary}
          accessible={false}
          aria-hidden
        />
        <Text variant="card">{strings.guestTitle}</Text>
        <Text tone="muted">{strings.guestBody}</Text>
      </View>
      <Card>
        <Text variant="card" accessibilityRole="header">
          {contributionCopy.myPlaces}
        </Text>
        <Text tone="muted">{contributionCopy.profileBody}</Text>
        <Button secondary onPress={() => router.push('/contributions')}>
          {contributionCopy.openMyPlaces}
        </Button>
      </Card>
      <View style={styles.section}>
        <Text variant="section" accessibilityRole="header">
          {strings.aboutTitle}
        </Text>
        <Text tone="muted">{strings.aboutBody}</Text>
      </View>
      <View style={styles.section}>
        <Text variant="card" accessibilityRole="header">
          {strings.previewTitle}
        </Text>
        <Text tone="muted">{strings.previewBody}</Text>
      </View>
      <Text variant="meta" tone="muted">
        {strings.version}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  guest: { padding: 20, gap: 12, borderWidth: 1, borderRadius: 12 },
  section: { gap: 12 },
});
