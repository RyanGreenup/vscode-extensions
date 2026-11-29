# @rs/ui-empty

Composable empty states for SolidJS.

```tsx
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@rs/ui-empty";

<Empty>
  <EmptyHeader>
    <EmptyMedia variant="icon">?</EmptyMedia>
    <EmptyTitle>No results</EmptyTitle>
    <EmptyDescription>Try another search.</EmptyDescription>
  </EmptyHeader>
  <EmptyContent>
    <button>Clear search</button>
  </EmptyContent>
</Empty>;
```

All parts accept div attributes and classes. `EmptyMedia` supports `default` and
`icon` variants; its theme hook remains `data-slot="empty-icon"`. Use Tailwind
CSS with `@rs/design-system/base.css` and a theme, and scan this package's
source. No package stylesheet is required.
