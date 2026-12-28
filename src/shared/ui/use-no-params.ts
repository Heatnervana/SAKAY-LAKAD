import { useNavigation, useRoute } from 'expo-router';
import { useEffect } from 'react';

// A page opened by its address gets its stack's anchor built beneath it, and
// Expo Router 58 copies the page's parameters onto that anchor. Going back
// then shows them in the address, such as `/?placeId=demo-falls`, and the
// header's back link points there. A screen that takes no parameters calls
// this to drop any it was handed.
export function useNoParams() {
  const navigation = useNavigation<{
    replaceParams(params: undefined): void;
  }>();
  const { params } = useRoute();
  const handed = params !== undefined && Object.keys(params).length > 0;
  useEffect(() => {
    if (handed) navigation.replaceParams(undefined);
  }, [handed, navigation]);
}
