# @rs/ui-spinner

A loading spinner for SolidJS, styled with Tailwind CSS utility classes.

```tsx
import { Spinner } from "@rs/ui-spinner";

<Spinner aria-label="Saving" class="size-6" />;
```

The consuming app must let Tailwind scan this package for class names, for
example with `@source "<path to>/packages/ui/spinner/src";` in its stylesheet.

## Scripts

- `pnpm run build`: bundle with tsdown
- `pnpm run test`: run the browser tests with Vitest
