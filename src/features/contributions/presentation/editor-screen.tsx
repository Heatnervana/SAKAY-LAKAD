import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { FieldTarget } from '@/shared/ui/form';
import { Button, Screen, Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';
import { useLocalReadOnce } from '@/shared/ui/use-local-read';

import { readDraft, saveDraft, type StoredDraft } from '../data/draft-store';
import { createAutosaver } from '../domain/autosave';
import {
  compileListing,
  editorSteps,
  finishedSteps,
  type EditorStep,
  type Problem,
} from '../domain/compile-listing';
import { contributionCopy as copy, describeProblem } from './contribution-copy';
import { PhotosStep, PlaceStep } from './place-steps';
import { PreviewStep } from './preview-step';
import { PricesStep } from './price-step';
import { DirectionsStep, LegsStep } from './route-steps';
import { nextSaveStatus, type SaveStatus } from './save-status';
import type { Edit, FieldState } from './step-props';

export default function EditorScreen() {
  const { draftId } = useLocalSearchParams<{ draftId: string }>();
  return <DraftLoader key={draftId} id={draftId} />;
}

function DraftLoader({ id }: { id: string }) {
  const router = useRouter();
  const read = useCallback(() => readDraft(id), [id]);
  const { state, reload } = useLocalReadOnce(read);
  if (state.status === 'loading')
    return (
      <Screen insetTop={false}>
        <Text accessibilityLiveRegion="polite">{copy.loadingDraft}</Text>
      </Screen>
    );
  if (state.status === 'error')
    return (
      <Screen insetTop={false}>
        <Text role="alert">{copy.draftError}</Text>
        <Button onPress={reload}>{copy.retry}</Button>
      </Screen>
    );
  const stored = state.value;
  if (!stored || stored.state === 'damaged')
    return (
      <Screen insetTop={false}>
        <Text variant="title" accessibilityRole="header">
          {copy.missingTitle}
        </Text>
        <Text>{stored ? copy.damagedBody : copy.missingBody}</Text>
        <Button onPress={() => router.dismissTo('/contributions')}>
          {copy.openMyPlaces}
        </Button>
      </Screen>
    );
  return <Editor stored={stored} />;
}

// A blank form is not a wall of errors: these wait until the contributor has
// left the step once. A mistyped value is shown as soon as it is typed.
const waitsForAttempt: readonly Problem['code'][] = [
  'required',
  'no-legs',
  'needs-drive',
];

type StepState = 'complete' | 'attention' | undefined;

function Editor({ stored }: { stored: StoredDraft & { state: 'ready' } }) {
  const [draft, setDraft] = useState(stored.draft);
  const latest = useRef(stored.draft);
  const [save, setSave] = useState<SaveStatus>({
    status: 'saved',
    at: stored.updatedAt,
  });
  const [saver] = useState(() =>
    createAutosaver(saveDraft, (event) =>
      setSave((current) => nextSaveStatus(current, event)),
    ),
  );
  // `target` names the field a problem link pointed at, until it is reached.
  const [view, setView] = useState<{
    step: EditorStep;
    openLeg: string | null;
    target: string | null;
    attempted: readonly EditorStep[];
  }>(() => ({
    step: 'place',
    openLeg: null,
    target: null,
    // Leaving a step is not saved, so a reopened draft counts its finished
    // steps as left. Unfinished ones wait to be left again.
    attempted: finishedSteps(stored.draft),
  }));
  const [reached] = useState<FieldTarget>(() => ({
    onReached: () => setView((current) => ({ ...current, target: null })),
  }));

  // Every change is queued for saving at once, so leaving never loses typing.
  const edit: Edit = (change) => {
    const next = change(latest.current);
    if (next !== latest.current) {
      latest.current = next;
      setDraft(next);
      saver.push(next);
    }
    return next;
  };

  // Leaving a step counts as attempting it. Opening the preview attempts all.
  const goTo = (
    step: EditorStep,
    openLeg: string | null = null,
    target: string | null = null,
  ) =>
    setView((current) => {
      if (step === current.step) return { ...current, openLeg, target };
      const attempted =
        step === 'preview'
          ? editorSteps
          : current.attempted.includes(current.step)
            ? current.attempted
            : [...current.attempted, current.step];
      return { step, openLeg, target, attempted };
    });

  const { problems, listing } = compileListing(draft);
  const shown = problems.filter(
    (problem) =>
      !waitsForAttempt.includes(problem.code) ||
      view.attempted.includes(problem.step),
  );
  const field = (name: string): FieldState => {
    const problem = shown.find((item) => item.field === name);
    return {
      error: problem && describeProblem(problem, draft).message,
      target: view.target === name ? reached : undefined,
    };
  };
  const finished: readonly EditorStep[] = finishedSteps(draft, problems);
  const stateOf = (step: EditorStep): StepState => {
    if (shown.some((problem) => problem.step === step)) return 'attention';
    return view.attempted.includes(step) && finished.includes(step)
      ? 'complete'
      : undefined;
  };

  const index = editorSteps.indexOf(view.step);
  const previous = index > 0 ? editorSteps[index - 1] : null;
  const next = index + 1 < editorSteps.length ? editorSteps[index + 1] : null;
  const step = { draft, edit, field };

  return (
    // The key starts each step at the top of a fresh scroll view.
    <Screen
      key={view.step}
      insetTop={false}
      footer={
        <>
          <SaveLine save={save} onRetry={saver.retry} />
          {!next && (
            <Text variant="meta" tone="muted">
              {copy.submitUnavailable}
            </Text>
          )}
          <View style={styles.nav}>
            {previous && (
              <Button
                secondary
                accessibilityLabel={copy.backTo(copy.steps[previous])}
                onPress={() => goTo(previous)}
              >
                {copy.back}
              </Button>
            )}
            {next ? (
              <Button style={styles.forward} onPress={() => goTo(next)}>
                {copy.next(copy.steps[next])}
              </Button>
            ) : (
              <Button style={styles.forward} disabled>
                {copy.submit}
              </Button>
            )}
          </View>
        </>
      }
    >
      <View style={styles.steps}>
        {editorSteps.map((item, position) => (
          <StepDot
            key={item}
            number={position + 1}
            title={copy.steps[item]}
            state={stateOf(item)}
            selected={item === view.step}
            onPress={() => goTo(item)}
          />
        ))}
      </View>
      <View style={styles.heading}>
        <Text variant="meta" tone="primary">
          {copy.stepOf(index + 1, editorSteps.length)}
        </Text>
        <Text variant="title" accessibilityRole="header">
          {copy.steps[view.step]}
        </Text>
      </View>
      {view.step === 'place' && <PlaceStep {...step} />}
      {view.step === 'photos' && <PhotosStep draft={draft} />}
      {view.step === 'directions' && <DirectionsStep {...step} />}
      {view.step === 'legs' && (
        <LegsStep
          {...step}
          shown={shown}
          openLeg={view.openLeg}
          onOpen={(openLeg) =>
            setView((current) => ({ ...current, openLeg, target: null }))
          }
        />
      )}
      {view.step === 'prices' && <PricesStep {...step} />}
      {view.step === 'preview' && (
        <PreviewStep
          draft={draft}
          listing={listing}
          problems={problems}
          onFix={(problem) => {
            const [scope, key] = problem.field.split('.');
            goTo(problem.step, scope === 'leg' ? key : null, problem.field);
          }}
        />
      )}
    </Screen>
  );
}

function StepDot({
  number,
  title,
  state,
  selected,
  onPress,
}: {
  number: number;
  title: string;
  state: StepState;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const tone = selected
    ? { ground: colors.primary, ink: colors.onPrimary, edge: colors.primary }
    : state === 'attention'
      ? {
          ground: colors.errorGround,
          ink: colors.errorInk,
          edge: colors.errorInk,
        }
      : state === 'complete'
        ? {
            ground: colors.successGround,
            ink: colors.successInk,
            edge: colors.successInk,
          }
        : {
            ground: colors.surface,
            ink: colors.ink,
            edge: colors.controlBorder,
          };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.goToStep(
        number,
        title,
        state && copy.stepState[state],
      )}
      accessibilityState={{ selected }}
      aria-current={selected ? 'step' : undefined}
      onPress={onPress}
      style={styles.step}
    >
      <View
        style={[
          styles.dot,
          { backgroundColor: tone.ground, borderColor: tone.edge },
        ]}
      >
        {state && !selected ? (
          <Ionicons
            name={state === 'complete' ? 'checkmark' : 'alert'}
            size={20}
            color={tone.ink}
            accessible={false}
            aria-hidden
          />
        ) : (
          <Text variant="label" style={{ color: tone.ink }}>
            {number}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function SaveLine({
  save,
  onRetry,
}: {
  save: SaveStatus;
  onRetry: () => void;
}) {
  const { colors } = useTheme();
  if (save.status === 'failed')
    return (
      <>
        <Text variant="meta" role="alert" style={{ color: colors.errorInk }}>
          {copy.saveFailed}
        </Text>
        <Button secondary onPress={onRetry}>
          {copy.saveRetry}
        </Button>
      </>
    );
  if (save.status === 'gone')
    return (
      <Text variant="meta" role="alert" style={{ color: colors.errorInk }}>
        {copy.discardedElsewhere}
      </Text>
    );
  return (
    <Text variant="meta" tone="muted">
      {save.status === 'saving' ? copy.saving : copy.savedAt(save.at)}
    </Text>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: 'row' },
  step: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { gap: 8 },
  nav: { flexDirection: 'row', gap: 8 },
  forward: { flex: 1 },
});
