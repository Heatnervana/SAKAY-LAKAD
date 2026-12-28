import { Stack } from 'expo-router';

import { contributionCopy } from '@/features/contributions/presentation/contribution-copy';
import { useHeaderOptions } from '@/shared/ui/header-options';
import { useNoParams } from '@/shared/ui/use-no-params';

// A draft opened by its address, or reloaded, keeps My places beneath it.
export const unstable_settings = { anchor: 'index' };

export default function ContributionsLayout() {
  // The editor keeps its draftId on its own route; this one takes none.
  useNoParams();
  return (
    <Stack screenOptions={useHeaderOptions()}>
      <Stack.Screen
        name="index"
        options={{ title: contributionCopy.myPlaces }}
      />
      <Stack.Screen
        name="[draftId]"
        options={{ title: contributionCopy.listYourPlace }}
      />
    </Stack>
  );
}
