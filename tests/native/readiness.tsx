import { focusManager, onlineManager } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';

import { Button, Card, Screen, Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';

import {
  removeProbeData,
  runProbes,
  runWriteLoop,
  type ProbeResult,
} from './readiness-probes';

const watchOnline = (notify: () => void) => onlineManager.subscribe(notify);
const isOnline = () => onlineManager.isOnline();

// What TanStack Query believes about the network and the app's focus, live.
// Each focus change is counted, since the screen is hidden while in background.
function Lifecycle() {
  const online = useSyncExternalStore(watchOnline, isOnline);
  const [focus, setFocus] = useState({ changes: 0, focused: true });
  useEffect(
    () =>
      focusManager.subscribe((focused) =>
        setFocus((seen) => ({ changes: seen.changes + 1, focused })),
      ),
    [],
  );
  return (
    <Card>
      <Text variant="card">Lifecycle</Text>
      <Text accessibilityLiveRegion="polite">
        {`Network: ${online ? 'online' : 'offline'}`}
      </Text>
      <Text>
        {`Focus changes: ${focus.changes}, last ${focus.focused ? 'focused' : 'in background'}`}
      </Text>
    </Card>
  );
}

// Development builds only: src/app/readiness.tsx loads this behind __DEV__,
// so release bundles leave it out. Open it with
// adb shell am start -a android.intent.action.VIEW -d "sakaylakad-dev://readiness"
// The wording stays here rather than in shared strings because it never ships.
export default function Readiness() {
  const { colors } = useTheme();
  const [results, setResults] = useState<ProbeResult[]>();
  const [busy, setBusy] = useState(true);
  const [writes, setWrites] = useState<number>();
  const [note, setNote] = useState('');
  const stop = useRef(false);

  async function run() {
    setBusy(true);
    setNote('');
    setResults(await runProbes());
    setBusy(false);
  }

  // The probes run once on opening, so a relaunch after a force-stop shows
  // what survived without a tap.
  useEffect(() => {
    let open = true;
    void runProbes().then((first) => {
      if (!open) return;
      setResults(first);
      setBusy(false);
    });
    return () => {
      open = false;
      stop.current = true;
    };
  }, []);

  async function loop() {
    stop.current = false;
    setWrites(0);
    try {
      await runWriteLoop(() => stop.current, setWrites);
    } catch (error) {
      setNote(error instanceof Error ? error.message : String(error));
    }
  }

  async function clean() {
    setBusy(true);
    try {
      await removeProbeData();
      setResults(undefined);
      setNote('Probe files and entries removed.');
    } catch (error) {
      setNote(error instanceof Error ? error.message : String(error));
    }
    setBusy(false);
  }

  const failed = results?.filter((result) => !result.passed).length ?? 0;

  return (
    <Screen insetTop={false}>
      <Stack.Screen options={{ title: 'Native readiness' }} />
      <Text variant="title" accessibilityRole="header">
        Native readiness probes
      </Text>
      <Text tone="muted">
        Development builds only. Synthetic data in separate files and entries.
      </Text>
      <Lifecycle />
      {busy && <Text>Running…</Text>}
      {results && !busy && (
        <Text variant="section" accessibilityRole="header">
          {failed === 0
            ? `All ${results.length} probes passed`
            : `${failed} of ${results.length} probes failed`}
        </Text>
      )}
      {results?.map((result) => (
        <Card key={result.name}>
          <Text
            variant="card"
            style={{ color: result.passed ? colors.primary : colors.errorInk }}
          >
            {result.passed ? 'PASS' : 'FAIL'} · {result.name}
          </Text>
          <Text variant="meta">{result.detail}</Text>
        </Card>
      ))}
      <View style={{ gap: 12 }}>
        <Button disabled={busy} onPress={() => void run()}>
          Run probes
        </Button>
        <Button secondary disabled={writes !== undefined} onPress={loop}>
          Start write loop
        </Button>
        {writes !== undefined && (
          <Text accessibilityLiveRegion="polite">
            {`Writes: ${writes}. Force-stop the app now, then reopen this screen.`}
          </Text>
        )}
        <Button secondary disabled={busy} onPress={() => void clean()}>
          Remove probe data
        </Button>
        {note !== '' && <Text accessibilityRole="alert">{note}</Text>}
      </View>
    </Screen>
  );
}
