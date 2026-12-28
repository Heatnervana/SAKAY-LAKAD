import { uuid } from '@contracts/primitives';
import type {
  RouteStatus,
  RouteStatusesData,
  RouteStatusesRequest,
} from '@contracts/route-statuses';

// The server refuses a request with no items or with more than 50.
export const maxItemsPerRequest = 50;

// `revisionId` is null for a copy that did not come from the server, such as
// a demo copy.
export type SavedCopy = { routeId: string; revisionId: string | null };

// `uncheckable` holds the route IDs, as given, that cannot be asked about.
export type UpdateCheckPlan = {
  requests: RouteStatusesRequest[];
  uncheckable: string[];
};

type Asked = RouteStatusesRequest['items'][number];

const isUuid = (value: string) => uuid.safeParse(value).success;

// The server reads an ID in either letter case and writes it in lower case,
// so IDs are compared without regard to case and never rewritten.
const fold = (id: string) => id.toLowerCase();
const sameId = (a: string, b: string) => fold(a) === fold(b);

// Groups the saved copies a traveler chose into requests the server accepts.
// A copy with no server revision or a malformed ID is set aside, because one
// such item makes the server refuse the whole request. There is deliberately
// no way to check every saved route: saved route IDs may leave the device
// only when the traveler asks, so the caller passes the selection.
export function planUpdateCheck(
  selected: readonly SavedCopy[],
): UpdateCheckPlan {
  const seen = new Set<string>();
  const checkable: Asked[] = [];
  const uncheckable: string[] = [];
  for (const { routeId, revisionId } of selected) {
    const issued = isUuid(routeId);
    // One route is one saved copy, so a repeat is never asked about again.
    // Only a server ID is read without regard to case: the device tells its
    // own IDs apart by it, and none of those may drop out of the plan.
    const key = issued ? fold(routeId) : routeId;
    if (seen.has(key)) continue;
    seen.add(key);
    if (issued && revisionId !== null && isUuid(revisionId))
      checkable.push({ routeId, revisionId });
    else uncheckable.push(routeId);
  }

  const requests: RouteStatusesRequest[] = [];
  for (let start = 0; start < checkable.length; start += maxItemsPerRequest)
    requests.push({
      items: checkable.slice(start, start + maxItemsPerRequest),
    });
  return { requests, uncheckable };
}

// What the answer about one saved copy means for the traveler, under the
// route ID as the copy holds it. `closed` outranks `update`, and its `newer`
// says whether the published revision is another one than the copy's.
// `unavailable` is a route the server knows no public copy of, never
// published or never existing. It is not a removal.
export type UpdateNotice =
  | { routeId: string; kind: 'none' }
  | { routeId: string; kind: 'update'; revisionId: string; publishedAt: string }
  | {
      routeId: string;
      kind: 'closed';
      revisionId: string;
      publishedAt: string;
      newer: boolean;
    }
  | {
      routeId: string;
      kind: 'removed';
      reason: 'removed' | 'withdrawn';
      removedAt: string;
    }
  | { routeId: string; kind: 'unavailable' };

// Null when the answer cannot be about the copy asked about.
function readStatus(
  { routeId, revisionId }: Asked,
  answer: RouteStatus,
): UpdateNotice | null {
  if (!sameId(answer.routeId, routeId)) return null;
  if (answer.status === 'unavailable') return { routeId, kind: 'unavailable' };
  if (answer.status === 'removed')
    return {
      routeId,
      kind: 'removed',
      reason: answer.reason,
      removedAt: answer.at,
    };

  // The server says changed exactly when it publishes another revision than
  // the one asked about. An answer that says otherwise is not for this copy.
  const newer = answer.status === 'changed';
  if (sameId(answer.currentRevisionId, revisionId) === newer) return null;
  const published = {
    revisionId: answer.currentRevisionId,
    publishedAt: answer.at,
  };
  // A closed route is never shown as merely having a newer version.
  if (answer.availability === 'closed')
    return { routeId, kind: 'closed', ...published, newer };
  return newer
    ? { routeId, kind: 'update', ...published }
    : { routeId, kind: 'none' };
}

// Reads the server's answer to one planned request: one notice per item, in
// request order. Null means the answer does not belong to this request and
// nothing may be labeled from it: a wrong "closed" or "up to date" is worse
// than "could not check".
export function readUpdateCheck(
  request: RouteStatusesRequest,
  data: RouteStatusesData,
): UpdateNotice[] | null {
  if (data.items.length !== request.items.length) return null;
  const notices: UpdateNotice[] = [];
  // The server answers in request order.
  for (const [position, asked] of request.items.entries()) {
    const notice = readStatus(asked, data.items[position]);
    if (notice === null) return null;
    notices.push(notice);
  }
  return notices;
}
