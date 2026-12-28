import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { strings } from '@/shared/strings';
import { ConfirmButton } from '@/shared/ui/form';
import { Button, Card, Screen, Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';
import { useLocalRead } from '@/shared/ui/use-local-read';
import { useNoParams } from '@/shared/ui/use-no-params';

import {
  createDraft,
  discardDraft,
  listDrafts,
  type StoredDraft,
} from '../data/draft-store';
import { compileListing } from '../domain/compile-listing';
import { emptyDraft, newDraftId } from '../domain/listing-draft';
import { contributionCopy as copy } from './contribution-copy';

export default function MyPlacesScreen() {
  useNoParams();
  const router = useRouter();
  const { colors } = useTheme();
  const { state, reload } = useLocalRead(listDrafts);
  const [start, setStart] = useState<'idle' | 'starting' | 'full' | 'error'>(
    'idle',
  );
  const [failed, setFailed] = useState<string | null>(null);

  const open = (draftId: string) =>
    router.push({ pathname: '/contributions/[draftId]', params: { draftId } });

  async function startListing() {
    setStart('starting');
    try {
      const draft = emptyDraft(newDraftId());
      if ((await createDraft(draft)) === 'full') return setStart('full');
      setStart('idle');
      open(draft.id);
    } catch {
      setStart('error');
    }
  }

  async function discard(id: string) {
    setFailed(null);
    try {
      await discardDraft(id);
      setStart('idle');
      reload();
    } catch {
      setFailed(id);
    }
  }

  return (
    <Screen insetTop={false}>
      <View style={styles.heading}>
        <Text variant="title" accessibilityRole="header">
          {copy.listYourPlace}
        </Text>
        <Text tone="muted">{copy.intro}</Text>
      </View>
      <View style={styles.heading}>
        <Button
          disabled={start === 'starting'}
          aria-busy={start === 'starting'}
          onPress={startListing}
        >
          {start === 'starting' ? copy.starting : copy.start}
        </Button>
        {(start === 'full' || start === 'error') && (
          <Text role="alert" style={{ color: colors.errorInk }}>
            {start === 'full' ? copy.full : copy.startError}
          </Text>
        )}
        <Text variant="meta" tone="muted">
          {copy.localOnly}
        </Text>
      </View>
      {state.status === 'loading' && (
        <Text accessibilityLiveRegion="polite">{copy.loading}</Text>
      )}
      {state.status === 'error' && (
        <>
          <Text role="alert">{copy.readError}</Text>
          <Button onPress={reload}>{copy.retry}</Button>
        </>
      )}
      {state.status === 'ready' && state.value.length === 0 && (
        <View style={[styles.empty, { borderColor: colors.divider }]}>
          <Text variant="section" accessibilityRole="header">
            {copy.noDraftsTitle}
          </Text>
          <Text tone="muted">{copy.noDraftsBody}</Text>
        </View>
      )}
      {state.status === 'ready' && state.value.length > 0 && (
        <View style={styles.list}>
          <Text variant="section" accessibilityRole="header">
            {copy.draftsTitle}
          </Text>
          {state.value.map((item) => (
            <DraftCard
              key={item.id}
              item={item}
              failed={failed === item.id}
              onOpen={() => open(item.id)}
              onDiscard={() => discard(item.id)}
            />
          ))}
        </View>
      )}
      <Button secondary onPress={() => router.dismissTo('/')}>
        {strings.backToExplore}
      </Button>
    </Screen>
  );
}

function DraftCard({
  item,
  failed,
  onOpen,
  onDiscard,
}: {
  item: StoredDraft;
  failed: boolean;
  onOpen: () => void;
  onDiscard: () => void;
}) {
  const ready = item.state === 'ready';
  const name = ready ? item.draft.place.name.trim() || copy.untitled : null;
  const left = ready ? compileListing(item.draft).problems.length : 0;
  return (
    <Card>
      {ready && name ? (
        <>
          <Text variant="card" accessibilityRole="header">
            {name}
          </Text>
          <Text variant="meta" tone="primary">
            {copy.draftStatus}
          </Text>
          <Text>
            {left === 0 ? copy.readyToPreview : copy.thingsLeft(left)}
          </Text>
          <Text variant="meta" tone="muted">
            {copy.savedOn(item.updatedAt)}
          </Text>
          <Button
            accessibilityLabel={copy.continueNamed(name)}
            onPress={onOpen}
          >
            {copy.continueEditing}
          </Button>
        </>
      ) : (
        <>
          <Text variant="card" accessibilityRole="header">
            {copy.damaged}
          </Text>
          <Text>{copy.damagedBody}</Text>
        </>
      )}
      {failed && <Text role="alert">{copy.discardError}</Text>}
      <ConfirmButton
        label={copy.discard}
        accessibilityLabel={name ? copy.discardNamed(name) : copy.discardDraft}
        question={copy.discardQuestion(name ?? copy.thisDraft)}
        confirmLabel={copy.discardConfirm}
        cancelLabel={copy.discardCancel}
        onConfirm={onDiscard}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 8 },
  list: { gap: 16 },
  empty: { gap: 8, borderTopWidth: 1, paddingTop: 24 },
});
