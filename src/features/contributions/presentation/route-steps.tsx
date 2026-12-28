import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { routeCopy } from '@/features/routes/presentation/route-copy';
import {
  Choice,
  ConfirmButton,
  Field,
  Hint,
  useDescription,
} from '@/shared/ui/form';
import { Button, Card, IconButton, Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';

import type { Problem } from '../domain/compile-listing';
import {
  addLeg,
  draftLimits,
  moveLeg,
  patchLeg,
  patchRoute,
  removeLeg,
  type LegDraft,
  type ListingDraft,
} from '../domain/listing-draft';
import { contributionCopy as copy, legLabels } from './contribution-copy';
import type { StepProps } from './step-props';

type Variant = ListingDraft['route']['variant'];
type Mode = LegDraft['mode'];

const variants = (['commute', 'own-vehicle'] as const).map((value) => ({
  value,
  label: routeCopy.variants[value],
}));
const fareBases = (['person', 'vehicle'] as const).map((value) => ({
  value,
  label: copy.fareBases[value],
}));
const efforts = copy.effortLevels.map((label, index) => ({
  value: index + 1,
  label,
}));

export function DirectionsStep({ draft, edit, field }: StepProps) {
  const { route } = draft;
  return (
    <>
      <Text tone="muted">{copy.directionsIntro}</Text>
      <Text variant="label">
        {copy.destination(draft.place.name.trim() || copy.yourPlace)}
      </Text>
      <Field
        label={copy.origin}
        value={route.origin}
        onChange={(origin) =>
          edit((current) => patchRoute(current, { origin }))
        }
        help={copy.originHelp}
        {...field('route.origin')}
        maxLength={draftLimits.label}
      />
      <Choice
        label={copy.variant}
        options={variants}
        value={route.variant}
        onChange={(variant) =>
          edit((current) => patchRoute(current, { variant }))
        }
        help={copy.variantHelp[route.variant]}
      />
    </>
  );
}

// A commute has no drive. A drive already in the draft stays on offer for
// that leg, so it can be seen and changed.
function legModes(variant: Variant, current?: Mode): Mode[] {
  return variant === 'own-vehicle' || current === 'drive'
    ? ['drive', 'ride', 'walk']
    : ['ride', 'walk'];
}

export function LegsStep({
  draft,
  edit,
  field,
  shown,
  openLeg,
  onOpen,
}: StepProps & {
  shown: readonly Problem[];
  openLeg: string | null;
  onOpen: (key: string | null) => void;
}) {
  const { legs, variant } = draft.route;
  // A problem with the list as a whole is fixed by adding a leg, so the add
  // buttons carry it.
  const section = field('route.legs');
  const { id: sectionId, describe } = useDescription(section.error);
  const add = (mode: Mode) => {
    const next = edit((current) => addLeg(current, mode)).route.legs;
    onOpen(next[next.length - 1].key);
  };
  return (
    <>
      <Text tone="muted">{copy.legsIntro}</Text>
      <Hint {...section} nativeID={sectionId} />
      {legs.map((leg, index) => (
        <LegCard
          key={leg.key}
          leg={leg}
          number={index + 1}
          last={index + 1 === legs.length}
          variant={variant}
          open={leg.key === openLeg}
          left={
            shown.filter((problem) =>
              problem.field.startsWith(`leg.${leg.key}.`),
            ).length
          }
          edit={edit}
          field={field}
          onOpen={onOpen}
        />
      ))}
      {legs.length < draftLimits.legs ? (
        <View style={styles.row}>
          {legModes(variant).map((mode) => (
            <Button
              key={mode}
              secondary
              {...describe}
              onPress={() => add(mode)}
            >
              {copy.add[mode]}
            </Button>
          ))}
        </View>
      ) : (
        <Text variant="meta" tone="muted">
          {copy.legLimit}
        </Text>
      )}
    </>
  );
}

function summarize(leg: LegDraft) {
  const from = leg.from.trim();
  const to = leg.to.trim();
  const parts = [
    leg.mode === 'ride' ? leg.vehicle.trim() : '',
    from && to ? copy.legSummary(from, to) : from || to,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : copy.legBlank;
}

type TextKey = {
  [Key in keyof LegDraft]: LegDraft[Key] extends string ? Key : never;
}[Exclude<keyof LegDraft, 'key' | 'mode' | 'fareBasis'>];

function LegCard({
  leg,
  number,
  last,
  variant,
  open,
  left,
  edit,
  field,
  onOpen,
}: Pick<StepProps, 'edit' | 'field'> & {
  leg: LegDraft;
  number: number;
  last: boolean;
  variant: Variant;
  open: boolean;
  left: number;
  onOpen: (key: string | null) => void;
}) {
  const { colors } = useTheme();
  const labels = legLabels(leg.mode);
  const named = (label: string) => `${copy.leg(number)}, ${label}`;
  const set = (patch: Partial<Omit<LegDraft, 'key'>>) =>
    edit((current) => patchLeg(current, leg.key, patch));
  const problem = (name: string) => field(`leg.${leg.key}.${name}`);

  const text = (
    name: TextKey,
    options: Partial<ComponentProps<typeof Field>> = {},
  ) => (
    <Field
      label={labels[name]}
      accessibilityLabel={named(labels[name])}
      value={leg[name]}
      onChange={(value) => set({ [name]: value })}
      {...problem(name)}
      maxLength={draftLimits.label}
      {...options}
    />
  );
  const amount = (name: 'fare' | 'parking') =>
    text(name, {
      inputMode: 'decimal',
      help: copy.unknownAmount,
      maxLength: draftLimits.number,
    });
  const whole = (name: 'distance' | 'minutes' | 'wait', help?: string) =>
    text(name, { inputMode: 'numeric', help, maxLength: draftLimits.number });

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text variant="card" accessibilityRole="header" style={styles.title}>
          {copy.legTitle(number, routeCopy.modes[leg.mode])}
        </Text>
        <IconButton
          icon="arrow-up"
          accessibilityLabel={copy.moveUp(number)}
          disabled={number === 1}
          onPress={() => edit((current) => moveLeg(current, leg.key, -1))}
        />
        <IconButton
          icon="arrow-down"
          accessibilityLabel={copy.moveDown(number)}
          disabled={last}
          onPress={() => edit((current) => moveLeg(current, leg.key, 1))}
        />
      </View>
      {open ? (
        <>
          <Choice
            label={labels.mode}
            accessibilityLabel={named(labels.mode)}
            options={legModes(variant, leg.mode).map((value) => ({
              value,
              label: routeCopy.modes[value],
            }))}
            value={leg.mode}
            onChange={(mode) => set({ mode })}
            {...problem('mode')}
          />
          {leg.mode === 'ride' && (
            <>
              {text('vehicle', { placeholder: copy.vehiclePlaceholder })}
              {text('signboard', { help: copy.signboardHelp })}
            </>
          )}
          {text('from', { help: copy.landmarkHelp })}
          {text('to')}
          {leg.mode === 'ride' && (
            <>
              {amount('fare')}
              <Choice
                label={copy.fareBasis}
                accessibilityLabel={named(copy.fareBasis)}
                options={fareBases}
                value={leg.fareBasis}
                onChange={(fareBasis) => set({ fareBasis })}
              />
            </>
          )}
          {leg.mode === 'drive' && (
            <>
              {text('instruction', {
                help: copy.instructionHelp,
                multiline: true,
              })}
              {amount('parking')}
            </>
          )}
          {leg.mode === 'walk' && whole('distance')}
          {whole('minutes', copy.unknownTime)}
          {leg.mode === 'ride' && whole('wait', copy.unknownTime)}
          <Choice
            label={labels.effort}
            accessibilityLabel={named(labels.effort)}
            options={efforts}
            value={leg.effort}
            onChange={(effort) => set({ effort })}
            help={copy.effortHelp}
            {...problem('effort')}
          />
          <Button
            secondary
            accessibilityLabel={copy.closeLegNamed(number)}
            onPress={() => onOpen(null)}
          >
            {copy.closeLeg}
          </Button>
          <ConfirmButton
            label={copy.remove}
            accessibilityLabel={copy.removeLeg(number)}
            question={copy.removeLegQuestion(number)}
            confirmLabel={copy.removeConfirm}
            cancelLabel={copy.removeCancel}
            onConfirm={() => edit((current) => removeLeg(current, leg.key))}
          />
        </>
      ) : (
        <>
          <Text tone="muted">{summarize(leg)}</Text>
          {left > 0 && (
            <Text variant="meta" style={{ color: colors.errorInk }}>
              {copy.thingsLeft(left)}
            </Text>
          )}
          <Button
            secondary
            accessibilityLabel={copy.editLegNamed(number)}
            onPress={() => onOpen(leg.key)}
          >
            {copy.editLeg}
          </Button>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { flex: 1 },
});
