import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

type ReadState<T> =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T };

function useReader<T>(read: () => Promise<T>) {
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
  const start = useCallback(() => {
    reload();
    return () => {
      latestRead.current += 1;
    };
  }, [reload]);
  return { state, reload, start };
}

// Reads on-device data again each time the screen comes into focus.
export function useLocalRead<T>(read: () => Promise<T>) {
  const { state, reload, start } = useReader(read);
  useFocusEffect(start);
  return { state, reload };
}

// Reads once. An editor must not swap in a stored copy while it has edits.
export function useLocalReadOnce<T>(read: () => Promise<T>) {
  const { state, reload, start } = useReader(read);
  useEffect(start, [start]);
  return { state, reload };
}
