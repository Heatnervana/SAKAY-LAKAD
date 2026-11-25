import { useRouter } from 'expo-router';
import { strings } from '@/shared/strings';
import { Button, Screen, Text } from '@/shared/ui/primitives';

export default function NotFound() {
  const router = useRouter();
  return (
    <Screen insetTop={false}>
      <Text variant="title" accessibilityRole="header">
        {strings.notFoundTitle}
      </Text>
      <Text>{strings.notFoundBody}</Text>
      <Button onPress={() => router.replace('/')}>
        {strings.backToExplore}
      </Button>
    </Screen>
  );
}
