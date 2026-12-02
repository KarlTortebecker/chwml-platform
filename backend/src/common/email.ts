import { Transform } from 'class-transformer';

/** Adresse e-mail en minuscules et sans espaces : « A@x.cm » et « a@x.cm » désignent le même compte. */
export const EmailNormalise = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );
