import type { RouteLeg, RouteSnapshot } from '@contracts/route-snapshot';

const modeOrder: RouteLeg['mode'][] = ['ride', 'drive', 'walk'];

function total(values: (number | null)[]) {
  const known = values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  return { known, total: values.includes(null) ? null : known };
}

function modeShares(legs: RouteLeg[]) {
  const travel = total(legs.map((leg) => leg.minutes)).total;
  if (!travel) return [];

  const modes = modeOrder
    .map((mode, index) => {
      const minutes = legs.reduce(
        (sum, leg) => sum + (leg.mode === mode ? (leg.minutes ?? 0) : 0),
        0,
      );
      const whole = Math.floor((minutes * 100) / travel);
      return {
        mode,
        minutes,
        percent: whole,
        remainder: (minutes * 100) % travel,
        index,
      };
    })
    .filter((mode) => mode.minutes > 0);

  const left = 100 - modes.reduce((sum, mode) => sum + mode.percent, 0);
  const byRemainder = [...modes].sort(
    (a, b) => b.remainder - a.remainder || a.index - b.index,
  );
  for (const mode of byRemainder.slice(0, left)) mode.percent += 1;
  return modes.map(({ mode, percent }) => ({ mode, percent }));
}

export function summarizeRoute(route: RouteSnapshot) {
  // One traveler, one vehicle when applicable. Drive totals exclude fuel.
  const transport = total(
    route.legs.map((leg) => {
      if (leg.mode === 'ride') return leg.fare.centavos;
      return leg.mode === 'drive' ? leg.parkingCentavos : 0;
    }),
  );
  const time = total(
    route.legs.flatMap((leg) => [leg.minutes, leg.waitMinutes]),
  );
  const efforts = route.legs.map((leg) => leg.effort);
  return {
    transportCentavos: transport.total,
    knownTransportCentavos: transport.known,
    entranceCentavos: route.entranceCentavos,
    minutes: time.total,
    knownMinutes: time.known,
    effort: efforts.includes(null)
      ? null
      : Math.max(...efforts.map((value) => value ?? 0)),
    modeShares: modeShares(route.legs),
  };
}
