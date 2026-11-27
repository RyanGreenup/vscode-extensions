# @rs/ui-badge

Status labels for SolidJS, with semantic color variants, three sizes, pills and
Ark UI `asChild` composition.

## Usage

```tsx
import { Badge, badgeVariants, type BadgeVariant } from "@rs/ui-badge";

<Badge variant="success" size="sm" pill>
  Published
</Badge>;
```

`variant` accepts `default`, `secondary`, `outline`, `ghost`, `link`,
`destructive`, `info`, `success` and `warning`. `size` accepts `sm`, `md`
(default) and `lg`. `badgeVariants` exposes the same styles for custom
composition; `BadgeProps` and `BadgeVariant` are exported types.

To render a link without an extra wrapper:

```tsx
<Badge
  asChild={(props) => (
    <a {...props()} href="/releases">
      Release notes
    </a>
  )}
/>
```

## Styles

Import Tailwind CSS, `@rs/design-system/base.css` and a design-system theme in
the consuming app. Let Tailwind scan this package; the showcase app already
scans all packages under `packages/ui` with its shared `@source` line. There is
no package stylesheet to import.

Colors and the default radius use design-system tokens. The upstream
`data-slot="badge"`, `data-size`, `data-pill` and `data-variant` hooks are
preserved so scoped themes can override the appearance.

## Scripts

- `pnpm run build`: bundle with tsdown
- `pnpm run test`: run the browser tests with Vitest
