import { StyleSheet, View } from 'react-native';

import type { RouteLeg, RouteSnapshot } from '@contracts/route-snapshot';
import { Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';

import { summarizeRoute } from '../domain/route-summary';
import { formatFare, routeCopy as copy } from './route-copy';

// `note` says where the directions come from: a bundled sample by default.
export function DirectionsHeading({
  route,
  note = copy.fictional,
}: {
  route: RouteSnapshot;
  note?: string;
}) {
  return (
    <View style={styles.group}>
      <Text variant="meta" tone="primary">
        {copy.variants[route.variant]}
      </Text>
      <Text accessibilityRole="header" variant="title">
        {copy.title(route.destination)}
      </Text>
      <Text tone="muted">{copy.from(route.origin)}</Text>
      <Text variant="meta" tone="muted">
        {note}
      </Text>
    </View>
  );
}

export function TripOverview({
  route,
  heading,
  identity,
  showEntrance = true,
}: {
  route: RouteSnapshot;
  heading: string;
  identity?: string;
  showEntrance?: boolean;
}) {
  const { colors } = useTheme();
  const summary = summarizeRoute(route);
  const modeTones = {
    ride: colors.primary,
    drive: colors.ink,
    walk: colors.controlBorder,
  };
  return (
    <View
      style={[
        styles.overview,
        { backgroundColor: colors.surface, borderColor: colors.divider },
      ]}
    >
      <Text accessibilityRole="header" variant="section">
        {heading}
      </Text>
      {identity && <Text>{identity}</Text>}
      <View style={styles.metrics}>
        <Metric
          label={copy.transport}
          value={
            summary.transportCentavos === null
              ? copy.incomplete
              : formatFare(summary.transportCentavos)
          }
        />
        <Metric
          label={copy.duration}
          value={
            summary.minutes === null
              ? copy.incomplete
              : copy.minutes(summary.minutes)
          }
        />
        <Metric
          label={copy.effort}
          value={
            summary.effort === null
              ? copy.unknown
              : copy.effortLabels[summary.effort - 1]
          }
        />
      </View>
      {summary.transportCentavos === null &&
        summary.knownTransportCentavos > 0 && (
          <Text variant="meta">
            {copy.knownFare(formatFare(summary.knownTransportCentavos))}
          </Text>
        )}
      {summary.minutes === null && summary.knownMinutes > 0 && (
        <Text variant="meta">{copy.knownTime(summary.knownMinutes)}</Text>
      )}
      <Text variant="meta" tone="muted">
        {route.variant === 'commute'
          ? copy.oneTraveler
          : copy.ownVehicleAssumptions}
      </Text>
      {showEntrance && (
        <Text variant="meta">{entranceLine(summary.entranceCentavos)}</Text>
      )}
      {summary.modeShares.length > 0 ? (
        <View style={styles.group}>
          <Text variant="meta" tone="muted">
            {copy.timeByMode}
          </Text>
          <View
            style={styles.modeBar}
            aria-hidden
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {summary.modeShares.map(({ mode, percent }) => (
              <View
                key={mode}
                style={[
                  styles.modeSegment,
                  { flexGrow: percent, backgroundColor: modeTones[mode] },
                ]}
              />
            ))}
          </View>
          <View style={styles.legend}>
            {summary.modeShares.map(({ mode, percent }) => (
              <View key={mode} style={styles.legendItem}>
                <View
                  aria-hidden
                  style={[styles.swatch, { backgroundColor: modeTones[mode] }]}
                />
                <Text variant="meta">
                  {copy.modeShare(copy.modes[mode], percent)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <Text variant="meta" tone="muted">
          {copy.modeIncomplete}
        </Text>
      )}
    </View>
  );
}

export function Directions({
  route,
  checked = copy.checked,
}: {
  route: RouteSnapshot;
  checked?: string;
}) {
  return (
    <>
      <TripOverview route={route} heading={copy.overview} />
      <View style={styles.timeline}>
        <Text accessibilityRole="header" variant="section">
          {copy.steps}
        </Text>
        {route.legs.map((leg, index) => (
          <Step
            key={index}
            leg={leg}
            number={index + 1}
            last={index + 1 === route.legs.length}
          />
        ))}
      </View>
      <View style={styles.group}>
        <Text variant="meta" tone="muted">
          {checked}
        </Text>
        <Text variant="meta" tone="muted">
          {copy.noReturn}
        </Text>
      </View>
    </>
  );
}

function charge(centavos: number | null) {
  if (centavos === null) return copy.unknown;
  return centavos === 0 ? copy.free : formatFare(centavos);
}

function entranceLine(centavos: number | null) {
  if (centavos === null) return copy.entranceUnknown;
  return centavos === 0
    ? copy.entranceFree
    : copy.entrance(formatFare(centavos));
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text variant="meta" tone="muted">
        {label}
      </Text>
      <Text variant="card">{value}</Text>
    </View>
  );
}

function Step({
  leg,
  number,
  last,
}: {
  leg: RouteLeg;
  number: number;
  last: boolean;
}) {
  const { colors } = useTheme();
  const title =
    leg.mode === 'ride'
      ? leg.vehicle
      : leg.mode === 'drive'
        ? copy.modes.drive
        : copy.walk(leg.distanceMeters);
  return (
    <View style={styles.step}>
      <View style={styles.markerColumn} aria-hidden>
        <View style={[styles.marker, { backgroundColor: colors.primary }]}>
          <Text variant="label" tone="onPrimary">
            {number}
          </Text>
        </View>
        {!last && (
          <View
            style={[styles.line, { backgroundColor: colors.controlBorder }]}
          />
        )}
      </View>
      <View style={styles.stepBody}>
        <Text
          accessibilityRole="header"
          accessibilityLabel={copy.step(number, title)}
          variant="card"
        >
          {title}
        </Text>
        {leg.mode === 'ride' && (
          <>
            <Text variant="label">{copy.signboard(leg.signboard)}</Text>
            <Text>{copy.board(leg.boardAt)}</Text>
            <Text>{copy.drop(leg.dropAt)}</Text>
            <Text variant="meta" tone="primary">
              {copy.fare(charge(leg.fare.centavos), leg.fare.basis)}
            </Text>
          </>
        )}
        {leg.mode !== 'ride' && (
          <>
            <Text>{copy.start(leg.boardAt)}</Text>
            {leg.mode === 'drive' && <Text>{leg.instruction}</Text>}
            <Text>{copy.end(leg.dropAt)}</Text>
            {leg.mode === 'drive' && (
              <Text variant="meta" tone="primary">
                {copy.parking(charge(leg.parkingCentavos))}
              </Text>
            )}
          </>
        )}
        <Text variant="meta" tone="muted">
          {copy.time(
            leg.minutes === null ? copy.unknown : copy.minutes(leg.minutes),
            leg.waitMinutes === null
              ? copy.unknown
              : copy.minutes(leg.waitMinutes),
          )}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  overview: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metric: { minWidth: 100, flexGrow: 1, gap: 4 },
  modeBar: { flexDirection: 'row', gap: 2, height: 12 },
  modeSegment: { flexBasis: 0, minWidth: 4, borderRadius: 4 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 12, height: 12, borderRadius: 4 },
  timeline: { gap: 0 },
  step: { flexDirection: 'row', gap: 12, marginTop: 16 },
  markerColumn: { alignItems: 'center' },
  marker: {
    minWidth: 36,
    minHeight: 36,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: { flex: 1, marginBottom: -16, width: 1 },
  stepBody: { flex: 1, gap: 4, paddingTop: 4, paddingBottom: 4 },
});
