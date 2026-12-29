import { useState } from 'react';
import { View } from 'react-native';

import { Button } from './ui/button';
import { TextField } from './ui/fields';
import { Sheet } from './ui/sheet';
import { Text } from './ui/text';

const EMPTY = { name: '', number: '', expiry: '', cvv: '' };
type Values = typeof EMPTY;

const digits = (value: string) => value.replace(/\D/g, '');

/** Luhn checksum, which catches most mistyped card numbers. */
function passesLuhn(number: string) {
  let sum = 0;
  for (let i = 0; i < number.length; i++) {
    let n = Number(number[number.length - 1 - i]);
    if (i % 2 === 1) n = n * 2 > 9 ? n * 2 - 9 : n * 2;
    sum += n;
  }
  return sum % 10 === 0;
}

function validate({ name, number, expiry, cvv }: Values) {
  const errors: Partial<Values> = {};
  if (!name.trim()) errors.name = 'Enter the name on the card';
  const card = digits(number);
  if (card.length < 13 || !passesLuhn(card)) errors.number = 'Enter a valid card number';
  const [, month, year] = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry) ?? [];
  if (!month) errors.expiry = 'Use MM/YY';
  // A card stays valid through the last day of its expiry month.
  else if (new Date(2000 + Number(year), Number(month)) <= new Date()) errors.expiry = 'Card has expired';
  if (digits(cvv).length < 3) errors.cvv = '3 or 4 digits';
  return errors;
}

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Only the last four digits leave this form. */
  onDone: (last4: string) => void;
};

/**
 * Card entry. No payment provider is connected, so the details live only in this form's state
 * and are cleared when it closes: nothing is stored or sent.
 */
export function CardSheet({ visible, onClose, onDone }: Props) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Values>>({});

  const set = (key: keyof Values, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const reset = () => {
    setValues(EMPTY);
    setErrors({});
  };

  const close = () => {
    reset();
    onClose();
  };

  const submit = () => {
    const found = validate(values);
    if (Object.keys(found).length > 0) return setErrors(found);
    onDone(digits(values.number).slice(-4));
    close();
  };

  return (
    <Sheet visible={visible} title="Card Details" onClose={close}>
      <TextField
        label="Name on card"
        placeholder="Juan Dela Cruz"
        autoCapitalize="words"
        autoComplete="cc-name"
        value={values.name}
        onChangeText={(text) => set('name', text)}
        error={errors.name}
      />
      <TextField
        label="Card number"
        placeholder="1234 5678 9012 3456"
        icon="payment"
        keyboardType="number-pad"
        autoComplete="cc-number"
        value={values.number}
        onChangeText={(text) => set('number', digits(text).slice(0, 19).replace(/(.{4})(?=.)/g, '$1 '))}
        error={errors.number}
      />
      <View className="flex-row gap-md">
        <View className="flex-1">
          <TextField
            label="Expiry"
            placeholder="MM/YY"
            keyboardType="number-pad"
            autoComplete="cc-exp"
            value={values.expiry}
            onChangeText={(text) => set('expiry', digits(text).slice(0, 4).replace(/^(\d{2})(?=\d)/, '$1/'))}
            error={errors.expiry}
          />
        </View>
        <View className="flex-1">
          <TextField
            label="CVV"
            placeholder="123"
            keyboardType="number-pad"
            autoComplete="cc-csc"
            secureTextEntry
            value={values.cvv}
            onChangeText={(text) => set('cvv', digits(text).slice(0, 4))}
            error={errors.cvv}
          />
        </View>
      </View>
      <Text variant="body-sm" className="text-ink-2">
        Payments aren’t live yet. Your card details are not saved or sent.
      </Text>
      <Button label="Use This Card" onPress={submit} className="mt-sm" />
    </Sheet>
  );
}
