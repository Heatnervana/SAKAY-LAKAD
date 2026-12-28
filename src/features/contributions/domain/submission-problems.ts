import type { PriceKind, RouteVariant } from '@contracts/public-reads';

// What a listing draft still lacks before the server takes it for review:
// private.submission_problems in supabase/migrations/007_drafts.sql, repeated
// rule for rule, so that a member sees the server's list before sending, and
// offline too. The server still decides: this is a preview of its answer and
// not a permission.
//
// The server judges the draft it last saved, not the listing in hand: a
// submission carries the draft's ID and its version, and no listing. So this
// previews its answer only for the listing saved at the version submitted:
// one filled in here and not yet saved may lack nothing here and everything
// there. And a save has rules of its own, so it can refuse a listing that
// lacks nothing.
//
// A value is lacking when it is null, and text when it is blank too: empty
// once spaces, tabs, line feeds and carriage returns are trimmed from its
// ends. The SQL asks only for null, but a save trims those four from the ends
// of text and stores what is then empty as null (private.as_text in
// 005_public_reads.sql), so blank text in a listing is null in the draft the
// server judges. That holds for what a save stores. A draft opened from a
// published listing copies its text as it stands, and the columns ask only
// for a length: blank text written there outside a save is text to the
// server and lacking here. Nothing else is trimmed: the server keeps a
// no-break space as text. A category and a kind follow the same rule, though
// a save does not trim them: it refuses any that is not on its list, a blank
// one too. An effort is lacking only when it is null: a save refuses a zero,
// and that is not said here.
//
// Nothing is parsed and no other form is checked. A listing parsed for a save
// holds no blank text, but the type takes any, and so does this check. Fares,
// times, distances, hours and notes may stay unknown.
//
// Left to the server: a photo whose upload is not ready or whose rights are
// not confirmed, because a listing does not carry the state of an upload; and
// everything else a submission is refused for, among them sign-in, a
// confirmed email, the draft's state and version, a claim on a new place and
// the daily quota. So an empty result does not mean the server will accept
// the submission.

// Where a route starts or ends.
type End = { readonly name: string | null; readonly point: object | null };

// The part of a draft the check reads and no more, so that a draft is taken
// as it is saved and as it is read back: DraftContent and StoredDraftContent
// of @contracts/draft-content are each one of these as they stand.
export type ListingToSubmit = {
  readonly place: {
    readonly name: string | null;
    readonly category: string | null;
    readonly kind: string | null;
    readonly area: {
      readonly municipalityCode: string | null;
      readonly municipalityName: string | null;
    };
    readonly location: object | null;
    readonly sourceLabel: string | null;
  };
  readonly routes: readonly {
    readonly routeId: string;
    readonly variant: RouteVariant;
    readonly origin: End;
    readonly destination: End;
    readonly sourceLabel: string | null;
    readonly legs: readonly {
      readonly fromName: string | null;
      readonly toName: string | null;
      readonly effort: number | null;
    }[];
  }[];
  readonly prices: readonly {
    readonly routeId: string | null;
    readonly kind: PriceKind;
  }[];
};

// One key for each field that is lacking: the path the server names it by,
// with the server's reason code. Nothing lacking is an object with no key.
//
// This is the part of the server's map this check can produce. The
// fieldErrors of a VALIDATION_FAILED answer can hold more: not_ready and
// rights_unconfirmed under content.photos.<assetId>, and the faults of a
// request. So a screen that holds both holds reasons as text, of which
// 'required' is one.
//
// A route is named by its ID in lower case, whatever case the listing holds
// it in, so a caller that looks a route up in these paths folds its ID the
// same way.
export type SubmissionProblems = Readonly<Record<string, 'required'>>;

// One field and whether it is lacking: a row of a VALUES list in the SQL.
type Field = readonly [name: string, missing: boolean];

// What a drive states, each as an amount, a zero or an unknown. A missing
// entry would read as no cost at all.
const driveCosts: readonly PriceKind[] = ['fuel', 'toll', 'parking'];

// The server holds an ID as a uuid: it writes one in lower case and compares
// two without regard to letter case.
const fold = (id: string) => id.toLowerCase();

// Text with no character but those private.as_text trims from its ends:
// space, tab, line feed and carriage return. Not String.prototype.trim: it
// also removes a no-break space, which the server keeps as text.
const blank = /^[ \t\n\r]*$/;

// Text that is not there, or is blank.
const noText = (text: string | null) => text === null || blank.test(text);

// The server answers with a JSON object and promises no order of keys, so
// there is none to repeat. Keys are inserted in reading order: the place's
// fields, then content.routes, then each route as the listing in hand lists
// it, with its own fields first, then its legs, then its costs. A draft read
// back lists its routes in the server's order and not the order they were
// saved in, so the same problems can come in another order after a read.
export function submissionProblems(
  listing: ListingToSubmit,
): SubmissionProblems {
  const { place, routes, prices } = listing;
  const problems: Record<string, 'required'> = {};
  const report = (path: string, fields: readonly Field[]) => {
    for (const [name, missing] of fields) {
      if (missing) problems[`${path}.${name}`] = 'required';
    }
  };

  report('content.place', [
    ['name', noText(place.name)],
    ['category', noText(place.category)],
    ['kind', noText(place.kind)],
    ['area.municipalityCode', noText(place.area.municipalityCode)],
    ['area.municipalityName', noText(place.area.municipalityName)],
    ['location', place.location === null],
    ['sourceLabel', noText(place.sourceLabel)],
  ]);

  if (routes.length === 0) problems['content.routes'] = 'required';

  for (const route of routes) {
    const routeId = fold(route.routeId);
    const path = `content.routes.${routeId}`;
    report(path, [
      ['origin.name', noText(route.origin.name)],
      ['origin.point', route.origin.point === null],
      ['destination.name', noText(route.destination.name)],
      ['destination.point', route.destination.point === null],
      ['sourceLabel', noText(route.sourceLabel)],
      ['legs', route.legs.length === 0],
    ]);

    // A leg is named by its place in the list, from 0. The server names it by
    // its sequence less one, and a read returns the legs in the order of
    // their sequences. The two names agree while the stored sequences run
    // from 1 with no gap. A save numbers the legs so, as they are listed, and
    // private.copy_listing keeps the numbers of the revision it copies.
    route.legs.forEach((leg, index) => {
      report(`${path}.legs.${index}`, [
        ['fromName', noText(leg.fromName)],
        ['toName', noText(leg.toName)],
        ['effort', leg.effort === null],
      ]);
    });

    // Any price of the kind and of this route counts: optional or not, with
    // an amount, a zero or an unknown amount.
    if (route.variant === 'own_vehicle') {
      report(
        `${path}.prices`,
        driveCosts.map((kind): Field => [
          kind,
          !prices.some(
            (price) =>
              price.kind === kind &&
              price.routeId !== null &&
              fold(price.routeId) === routeId,
          ),
        ]),
      );
    }
  }
  return problems;
}
