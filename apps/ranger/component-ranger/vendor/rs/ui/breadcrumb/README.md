# @rs/ui-breadcrumb

Composable breadcrumb navigation with accessible current-page semantics.

## Usage

```tsx
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@rs/ui-breadcrumb";

<Breadcrumb aria-label="Project path">
  <BreadcrumbList>
    <BreadcrumbItem>
      <BreadcrumbLink href="/projects">Projects</BreadcrumbLink>
    </BreadcrumbItem>
    <BreadcrumbSeparator />
    <BreadcrumbItem>
      <BreadcrumbPage>Library</BreadcrumbPage>
    </BreadcrumbItem>
  </BreadcrumbList>
</Breadcrumb>;
```

`Breadcrumb` defaults to the accessible label `breadcrumb`. `BreadcrumbPage`
identifies the current page and is not navigable. `BreadcrumbSeparator` renders
a decorative chevron by default, or accepts custom children.
`BreadcrumbEllipsis` is decorative; wrap it in an explicitly labeled link or
button when it represents an action. All parts support Ark's callback-based
`asChild` composition.

## Styling

Use Tailwind v4 with [the design system](../../design-system/README.md) and a
theme. Scan this package for utility classes; the workspace showcase app already
scans `packages/ui`. No package stylesheet is required. Upstream `data-slot`
hooks are preserved for theme overrides.

## Development

`pnpm run build` bundles the package; `pnpm run test` runs its Chromium behavior
tests. SolidJS is a peer dependency.
