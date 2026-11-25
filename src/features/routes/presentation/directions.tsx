import { StyleSheet, View } from 'react-native';

import type { RouteLeg, RouteSnapshot } from '@contracts/route-snapshot';
import { Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';

import { summarizeRoute } from '../domain/route-summary';
import { formatFare, routeCopy as copy } from './route-copy';

export function DirectionsHeading({ route }: { route: RouteSnapshot }) {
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
        {copy.fictional}
      </Text>
    </View>
  );
}

export function Directions({ route }: { route: RouteSnapshot }) {
  const { colors } = useTheme();
  const summary = summarizeRoute(route);
  return (
    <>
      <View
        style={[
          styles.overview,
          { backgroundColor: colors.surface, borderColor: colors.divider },
        ]}
      >
        <Text accessibilityRole="header" variant="section">
          {copy.overview}
        </Text>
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
        <Text variant="meta">
          {copy.entrance(charge(summary.entranceCentavos))}
        </Text>
        {summary.modeShares.length > 0 && (
          <Text variant="meta" tone="muted">
            {copy.timeByMode(
              summary.modeShares
                .map(({ mode, percent }) => `${copy.modes[mode]} ${percent}%`)
                .join(' · '),
            )}
          </Text>
        )}
      </View>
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
          {copy.checked}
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
