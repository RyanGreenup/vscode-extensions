# @rs/ui-textarea

Textarea for SolidJS built on Ark UI Field, styled with Tailwind CSS.

```tsx
import { Field, FieldLabel } from "@rs/ui-field";
import { Textarea } from "@rs/ui-textarea";

<Field>
  <FieldLabel>Notes</FieldLabel>
  <Textarea placeholder="Anything else?" />
</Field>;
```

`Textarea` wraps Ark's `Field.Textarea`. Inside a `Field` it takes the field's
id, and its disabled, invalid, required and read-only state. It also works on
its own. It grows with its content (`field-sizing-content`); pass `autoresize`
for browsers without that CSS property.

The consuming app must let Tailwind scan this package for class names. The
showcase app does this for every package under `packages/ui` with one `@source`
line in its stylesheet.

## Scripts

- `pnpm run build`: bundle with tsdown
- `pnpm run test`: run the browser tests with Vitest
