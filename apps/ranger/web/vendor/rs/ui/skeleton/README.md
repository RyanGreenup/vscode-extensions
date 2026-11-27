# @rs/ui-skeleton

Loading placeholders for rectangles, avatars, and multiline content.

## Usage

```tsx
import { Skeleton, SkeletonCircle, SkeletonText } from "@rs/ui-skeleton";

<div aria-busy="true" aria-label="Loading profile">
  <SkeletonCircle />
  <Skeleton class="h-8 w-48" />
  <SkeletonText lines={3} />
</div>;
```

`Skeleton` and `SkeletonCircle` accept Ark div props, including `asChild`.
`SkeletonText` also accepts `lines` (default: 2); updates change the rendered
line count. Give loading regions an accessible label. Motion is disabled when
the user requests reduced motion. Exports `SkeletonTextProps`.

## Styling

The consuming app must load Tailwind CSS and `@rs/design-system/base.css`,
select a design-system theme, and scan this package for utility classes. No
package stylesheet is required. Upstream `data-slot` hooks are preserved for
theme overrides.
