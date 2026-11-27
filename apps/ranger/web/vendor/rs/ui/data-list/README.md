# @rs/ui-data-list

Display accessible label/value details in horizontal or stacked layouts.

```tsx
import {
  DataList,
  DataListItem,
  DataListItemLabel,
  DataListItemValue,
} from "@rs/ui-data-list";

<DataList orientation="horizontal" aria-label="Account">
  <DataListItem>
    <DataListItemLabel>Status</DataListItemLabel>
    <DataListItemValue>Active</DataListItemValue>
  </DataListItem>
</DataList>;
```

Exports the four parts above and `DataListProps`. The root is a `dl`; labels are
`dt` and values are `dd`. `orientation="horizontal"` is the default;
`orientation="vertical"` stacks each label above its value. Keep each
label/value pair in a `DataListItem`. Ark factory props, including `asChild`,
remain available.

Runtime dependencies: `@ark-ui/solid`, `cn` (plus the SolidJS peer).

## Styling

Use Tailwind CSS v4, import `@rs/design-system/base.css` and a design-system
theme, and include this package's source in Tailwind's scan. No package-specific
stylesheet is required. Semantic colors, radii, and upstream `data-slot` hooks
remain available to themes.
