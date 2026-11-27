# @rs/ui-item

Composable content rows for lists, links, media, and actions.

## Usage

```tsx
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemSeparator,
  ItemTitle,
} from "@rs/ui-item";

<ItemGroup>
  <Item variant="outline">
    <ItemContent>
      <ItemTitle>Project proposal</ItemTitle>
      <ItemDescription>Ready for review.</ItemDescription>
    </ItemContent>
  </Item>
  <ItemSeparator />
  <Item>
    <ItemTitle>Release notes</ItemTitle>
  </Item>
</ItemGroup>;
```

## API and behavior

- `ItemGroup` provides list semantics. Direct `Item` rows become list items,
  while nested content starts a new context. `ItemSeparator` is decorative
  inside the list.
- `Item` supports `variant="default" | "muted" | "outline"` and
  `size="default" | "sm" | "xs"`.
- `ItemMedia` supports `variant="default" | "icon" | "image"`.
- Content parts: `ItemContent`, `ItemTitle`, `ItemDescription`, `ItemActions`,
  `ItemHeader`, and `ItemFooter`.
- Ark-backed parts accept
  `asChild={props => <a {...props()} href="/details">Details</a>}`. An `asChild`
  link inside a group needs a surrounding list item so it keeps link semantics.
- `itemVariants` and `itemMediaVariants` expose the matching class recipes.
  `ItemProps` and `ItemMediaProps` are exported types.

## Styling

Use Tailwind CSS v4 with `@rs/design-system/base.css` and a theme. Include the
package sources in Tailwind scanning. No package-specific stylesheet import is
required. Semantic colors, radii, and the original `data-slot` hooks follow the
active [design system](../../design-system/README.md).
