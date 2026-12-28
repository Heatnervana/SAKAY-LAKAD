import { StyleSheet, View } from 'react-native';

import { Checkbox, Choice, Field } from '@/shared/ui/form';
import { Button, Card, Text } from '@/shared/ui/primitives';

import {
  addOffer,
  addPrice,
  draftLimits,
  patchOffer,
  patchPrice,
  removeOffer,
  removePrice,
  type OfferDraft,
  type PriceDraft,
} from '../domain/listing-draft';
import { contributionCopy as copy } from './contribution-copy';
import type { StepProps } from './step-props';

type Kind = PriceDraft['kind'];

const kinds = (['entrance', 'guide', 'rental', 'other'] as const).map(
  (value) => ({ value, label: copy.priceKinds[value] }),
);
const bases = (['person', 'group', 'item'] as const).map((value) => ({
  value,
  label: copy.priceBases[value],
}));
// The name a price starts with. “Other” has none, so the contributor names it.
const starterNames: Record<Kind, string> = { ...copy.priceKinds, other: '' };

// Changing the type renames a price only while its name is still a starter.
function retype(price: PriceDraft, kind: Kind) {
  const name = price.label.trim();
  const custom = name !== '' && !Object.values(starterNames).includes(name);
  return custom ? { kind } : { kind, label: starterNames[kind] };
}

export function PricesStep({ draft, edit, field }: StepProps) {
  // The first price is the entrance fee, because most places have one.
  const add = () =>
    edit((current) => {
      const kind = current.prices.some((price) => price.kind === 'entrance')
        ? 'other'
        : 'entrance';
      return addPrice(current, kind, starterNames[kind]);
    });
  return (
    <>
      <View style={styles.section}>
        <Text variant="section" accessibilityRole="header">
          {copy.pricesTitle}
        </Text>
        <Text tone="muted">{copy.pricesIntro}</Text>
        {draft.prices.map((price, index) => (
          <PriceCard
            key={price.key}
            price={price}
            number={index + 1}
            edit={edit}
            field={field}
          />
        ))}
        {draft.prices.length < draftLimits.prices ? (
          <Button secondary onPress={add}>
            {copy.addPrice}
          </Button>
        ) : (
          <Text variant="meta" tone="muted">
            {copy.priceLimit}
          </Text>
        )}
      </View>
      <View style={styles.section}>
        <Text variant="section" accessibilityRole="header">
          {copy.offersTitle}
        </Text>
        <Text tone="muted">{copy.offersIntro}</Text>
        {draft.offers.map((offer, index) => (
          <OfferCard
            key={offer.key}
            offer={offer}
            number={index + 1}
            edit={edit}
            field={field}
          />
        ))}
        {draft.offers.length < draftLimits.offers ? (
          <Button secondary onPress={() => edit(addOffer)}>
            {copy.addOffer}
          </Button>
        ) : (
          <Text variant="meta" tone="muted">
            {copy.offerLimit}
          </Text>
        )}
      </View>
    </>
  );
}

type CardProps = Pick<StepProps, 'edit' | 'field'> & { number: number };

function PriceCard({
  price,
  number,
  edit,
  field,
}: CardProps & { price: PriceDraft }) {
  const named = (label: string) => `${copy.price(number)}, ${label}`;
  const set = (patch: Partial<Omit<PriceDraft, 'key'>>) =>
    edit((current) => patchPrice(current, price.key, patch));
  const problem = (name: string) => field(`price.${price.key}.${name}`);
  return (
    <Card style={styles.card}>
      <Text variant="card" accessibilityRole="header">
        {copy.price(number)}
      </Text>
      <Choice
        label={copy.priceKind}
        accessibilityLabel={named(copy.priceKind)}
        options={kinds}
        value={price.kind}
        onChange={(kind) => set(retype(price, kind))}
        {...problem('kind')}
      />
      <Field
        label={copy.priceName}
        accessibilityLabel={named(copy.priceName)}
        value={price.label}
        onChange={(label) => set({ label })}
        {...problem('label')}
        maxLength={draftLimits.label}
      />
      <Field
        label={copy.priceAmount}
        accessibilityLabel={named(copy.priceAmount)}
        value={price.amount}
        onChange={(amount) => set({ amount })}
        help={copy.unknownAmount}
        {...problem('amount')}
        inputMode="decimal"
        maxLength={draftLimits.number}
      />
      <Choice
        label={copy.priceBasis}
        accessibilityLabel={named(copy.priceBasis)}
        options={bases}
        value={price.basis}
        onChange={(basis) => set({ basis })}
      />
      <Checkbox
        label={copy.priceOptional}
        accessibilityLabel={named(copy.priceOptional)}
        checked={price.optional}
        onChange={(optional) => set({ optional })}
      />
      <Button
        secondary
        accessibilityLabel={copy.removePrice(number)}
        onPress={() => edit((current) => removePrice(current, price.key))}
      >
        {copy.remove}
      </Button>
    </Card>
  );
}

function OfferCard({
  offer,
  number,
  edit,
  field,
}: CardProps & { offer: OfferDraft }) {
  const named = (label: string) => `${copy.offer(number)}, ${label}`;
  const set = (patch: Partial<Omit<OfferDraft, 'key'>>) =>
    edit((current) => patchOffer(current, offer.key, patch));
  const problem = (name: string) => field(`offer.${offer.key}.${name}`);
  return (
    <Card style={styles.card}>
      <Text variant="card" accessibilityRole="header">
        {copy.offer(number)}
      </Text>
      <Field
        label={copy.offerName}
        accessibilityLabel={named(copy.offerName)}
        value={offer.title}
        onChange={(title) => set({ title })}
        {...problem('title')}
        maxLength={draftLimits.label}
      />
      <Field
        label={copy.offerDetails}
        accessibilityLabel={named(copy.offerDetails)}
        value={offer.description}
        onChange={(description) => set({ description })}
        {...problem('description')}
        multiline
        maxLength={draftLimits.note}
      />
      <Button
        secondary
        accessibilityLabel={copy.removeOffer(number)}
        onPress={() => edit((current) => removeOffer(current, offer.key))}
      >
        {copy.remove}
      </Button>
    </Card>
  );
}

const styles = StyleSheet.create({
  section: { gap: 16 },
  card: { gap: 16 },
});
