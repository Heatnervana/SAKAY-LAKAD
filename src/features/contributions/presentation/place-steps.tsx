import { placeKinds } from '@/features/places/domain/place';
import { PlaceArt } from '@/features/places/presentation/place-art';
import { strings } from '@/shared/strings';
import { Choice, Field } from '@/shared/ui/form';
import { Text } from '@/shared/ui/primitives';

import {
  draftLimits,
  patchPlace,
  type ListingDraft,
} from '../domain/listing-draft';
import { contributionCopy as copy } from './contribution-copy';
import type { StepProps } from './step-props';

const categories = placeKinds.map((value) => ({
  value,
  label: strings.categories[value],
}));

export function PlaceStep({ draft, edit, field }: StepProps) {
  const { place } = draft;
  const set = (patch: Partial<ListingDraft['place']>) =>
    edit((current) => patchPlace(current, patch));
  return (
    <>
      <Field
        label={copy.place.name}
        value={place.name}
        onChange={(name) => set({ name })}
        {...field('place.name')}
        maxLength={draftLimits.label}
      />
      <Choice
        label={copy.place.category}
        options={categories}
        value={place.category}
        onChange={(category) => set({ category })}
        help={copy.place.categoryHelp}
        {...field('place.category')}
      />
      <Field
        label={copy.place.area}
        value={place.area}
        onChange={(area) => set({ area })}
        help={copy.place.areaHelp}
        {...field('place.area')}
        maxLength={draftLimits.label}
      />
      <Field
        label={copy.place.description}
        value={place.description}
        onChange={(description) => set({ description })}
        help={copy.place.descriptionHelp}
        {...field('place.description')}
        multiline
        maxLength={draftLimits.description}
      />
      <Field
        label={copy.place.hours}
        value={place.hours}
        onChange={(hours) => set({ hours })}
        help={copy.place.hoursHelp}
        optional
        maxLength={draftLimits.label}
      />
    </>
  );
}

// Uploads are not built yet, so this step shows what travelers get instead.
export function PhotosStep({ draft }: Pick<StepProps, 'draft'>) {
  const { category } = draft.place;
  if (!category) return <Text>{copy.photosNoCategory}</Text>;
  return (
    <>
      <Text>{copy.photosNone}</Text>
      <PlaceArt category={category} />
    </>
  );
}
