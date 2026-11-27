# @rs/ui-input

Text input for SolidJS built on Ark UI Field, styled with Tailwind CSS.

```tsx
import { Field, FieldLabel } from "@rs/ui-field";
import { Input } from "@rs/ui-input";

<Field>
  <FieldLabel>Email</FieldLabel>
  <Input placeholder="you@example.com" type="email" />
</Field>;
```

`Input` wraps Ark's `Field.Input`. Inside a `Field` it takes the field's id, and
its disabled, invalid, required and read-only state. It also works on its own.

- `size`: `sm`, `md` (default) or `lg`.
- `type`: defaults to `text`.
- `inputVariants` is exported for elements that must look like an input.

The consuming app must let Tailwind scan this package for class names. The
showcase app does this for every package under `packages/ui` with one `@source`
line in its stylesheet.

## Scripts

- `pnpm run build`: bundle with tsdown
- `pnpm run test`: run the browser tests with Vitest
