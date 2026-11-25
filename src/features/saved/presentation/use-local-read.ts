import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

type ReadState<T> =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T };

export function useLocalRead<T>(read: () => Promise<T>) {
  const [state, setState] = useState<ReadState<T>>({ status: 'loading' });
  const latestRead = useRef(0);
  const reload = useCallback(() => {
    const request = ++latestRead.current;
    setState({ status: 'loading' });
    void read().then(
      (value) => {
        if (request === latestRead.current)
          setState({ status: 'ready', value });
      },
      () => {
        if (request === latestRead.current) setState({ status: 'error' });
      },
    );
  }, [read]);
  useFocusEffect(
    useCallback(() => {
      reload();
      return () => {
        latestRead.current += 1;
      };
    }, [reload]),
  );
  return { state, reload };
}
