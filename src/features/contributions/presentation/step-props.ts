import type { FieldTarget } from '@/shared/ui/form';

import type { ListingDraft } from '../domain/listing-draft';

// Applies a pure change to the draft, queues the save and returns the result.
export type Edit = (
  change: (draft: ListingDraft) => ListingDraft,
) => ListingDraft;

export type StepProps = {
  draft: ListingDraft;
  edit: Edit;
  // What one field shows, by its problem name such as `place.name`: the
  // message when it has a problem worth showing now, and the target when a
  // problem link has just pointed at it. Spread onto the field.
  field: (name: string) => FieldState;
};

export type FieldState = { error?: string; target?: FieldTarget };
