# @rs/ui-button

A button for SolidJS built on Ark UI, styled with Tailwind CSS utility classes
and the shadcn theme tokens (`--primary`, `--destructive`, ...).

```tsx
import { Button } from "@rs/ui-button";

<Button variant="outline" size="lg" isLoading={saving()}>
  Save
</Button>;
```

The consuming app must let Tailwind scan this package for class names, for
example with `@source "<path to>/packages/ui/button/src";` in its stylesheet.

## Theme hooks

Every button has `data-button`, with `data-variant` and `data-size`. As the
trigger of a tooltip, a menu or a dialog (`asChild`), a button takes that part's
`data-slot` in place of `data-slot="button"`. Themes therefore select buttons
with `[data-button]`, which always holds.

## Scripts

- `pnpm run build`: bundle with tsdown
- `pnpm run test`: run the browser tests with Vitest
