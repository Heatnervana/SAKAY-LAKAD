import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { PlaceDetails } from '@/features/places/presentation/place-details';
import {
  Directions,
  DirectionsHeading,
} from '@/features/routes/presentation/directions';
import { Text } from '@/shared/ui/primitives';
import { useTheme } from '@/shared/ui/theme';

import type { Listing, Problem } from '../domain/compile-listing';
import type { ListingDraft } from '../domain/listing-draft';
import { contributionCopy as copy, describeProblem } from './contribution-copy';

// The traveler screens, filled from the draft. Until the draft is complete
// this lists what is missing instead, so nothing is previewed from guesses.
export function PreviewStep({
  draft,
  listing,
  problems,
  onFix,
}: {
  draft: ListingDraft;
  listing: Listing | null;
  problems: readonly Problem[];
  onFix: (problem: Problem) => void;
}) {
  const { colors } = useTheme();
  if (!listing)
    return (
      <View style={styles.list}>
        <Text variant="section" accessibilityRole="header">
          {copy.blockedTitle}
        </Text>
        <Text tone="muted">{copy.blockedBody}</Text>
        {problems.map((problem) => {
          const { location, message } = describeProblem(problem, draft);
          return (
            <Pressable
              key={`${problem.field}.${problem.code}`}
              accessibilityRole="button"
              accessibilityLabel={`${location}. ${message}`}
              onPress={() => onFix(problem)}
              style={({ pressed }) => [
                styles.problem,
                {
                  backgroundColor: colors.surface,
                  borderColor: pressed ? colors.primary : colors.divider,
                },
              ]}
            >
              <View style={styles.problemText}>
                <Text variant="meta" tone="muted">
                  {location}
                </Text>
                <Text>{message}</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={20}
                color={colors.primary}
                accessible={false}
                aria-hidden
              />
            </Pressable>
          );
        })}
      </View>
    );

  const [route] = listing.routes;
  return (
    <>
      <View style={[styles.badge, { backgroundColor: colors.offerGround }]}>
        <Text variant="label" style={{ color: colors.offerInk }}>
          {copy.previewBadge}
        </Text>
        <Text variant="meta" style={{ color: colors.offerInk }}>
          {copy.previewBody}
        </Text>
      </View>
      <Caption>{copy.previewPlace}</Caption>
      <PlaceDetails
        place={listing.place}
        routes={listing.routes}
        status={copy.previewStatus}
        notice={copy.previewNotice}
      />
      <Caption>{copy.previewRoute}</Caption>
      <DirectionsHeading route={route} note={copy.previewRouteNote} />
      <Directions route={route} checked={copy.previewChecked} />
    </>
  );
}

function Caption({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.caption, { borderColor: colors.divider }]}>
      <Text variant="label" tone="primary" accessibilityRole="header">
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  problem: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderRadius: 8,
  },
  problemText: { flex: 1, gap: 4 },
  badge: { gap: 4, padding: 16, borderRadius: 12 },
  caption: { borderTopWidth: 1, paddingTop: 16 },
});
