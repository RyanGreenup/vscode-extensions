# @rs/ui-scroll-area

A SolidJS scroll container built on Ark UI. It composes a viewport, content,
both scrollbar orientations, thumbs, and a corner, with optional edge fades.

## Usage

Add `@rs/ui-scroll-area` as a workspace dependency. SolidJS is a peer
dependency.

```tsx
import { ScrollArea } from "@rs/ui-scroll-area";

<ScrollArea class="h-64 w-80 rounded-lg border" scrollFade>
  <div class="space-y-4 p-4">
    <p>Scrollable content</p>
    {/* Add enough content to overflow the constrained viewport. */}
  </div>
</ScrollArea>;
```

Constrain the root's height or width so content can overflow. Both scrollbars
are included automatically; the corresponding bar appears on hover or while
scrolling only when that axis overflows. The viewport becomes keyboard focusable
even when only one axis overflows.

`ScrollArea` accepts Ark root props plus `scrollFade?: boolean`. The fade is
vertical and follows the viewport's current top/bottom scroll boundaries.
`class` applies to the root, not the viewport. `viewportRef` receives the
viewport, which is the element that scrolls, for code that sets the scroll
position from outside. The `cn-scroll-area` and `cn-scroll-area-viewport` hooks
remain available for targeted styling.

`useScrollArea` reads the Ark scroll-area context. Call it from a child
component rendered inside `ScrollArea` to access scroll state, `scrollTo`, or
`scrollToEdge`:

```tsx
import { useScrollArea } from "@rs/ui-scroll-area";

function ScrollToEnd() {
  const scrollArea = useScrollArea();
  return (
    <button
      type="button"
      onClick={() => scrollArea().scrollToEdge({ edge: "bottom" })}
    >
      Jump to end
    </button>
  );
}
```

`ScrollAreaScrollbar` is exported for custom compositions inside an Ark
scroll-area provider. It includes a thumb and accepts an `orientation` prop
(defaulting to vertical). Do not add it to the standard `ScrollArea` unless you
intentionally want an extra scrollbar. `ScrollAreaProps` and
`ScrollAreaScrollbarProps` are exported.

## Styles

No package stylesheet is required. Import Tailwind CSS,
`@rs/design-system/base.css`, and a theme in your app stylesheet. Ensure
Tailwind scans this package's source; the workspace app scans `packages/ui` with
one shared source directive. The design system supplies the scrollbar utility
and focus/foreground tokens. All upstream `data-slot` hooks remain available to
themes.

See the [design system](../../design-system/README.md) for theme setup.
