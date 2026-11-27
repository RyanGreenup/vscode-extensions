# @rs/ui-separator

A horizontal or vertical rule between content.

```tsx
import { Separator } from "@rs/ui-separator";

<Separator />
<Separator orientation="vertical" />;
```

The consuming app must let Tailwind scan this package for class names. The
showcase app does this for every package under `packages/ui` with one `@source`
line in its stylesheet.

## Scripts

- `pnpm run build`: bundle with tsdown
- `pnpm run test`: run the browser tests with Vitest
