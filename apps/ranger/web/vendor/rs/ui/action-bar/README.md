# @rs/ui-action-bar

A floating selection toolbar with controlled or uncontrolled open state, a live
count, Escape dismissal and arrow-key navigation.

## Usage

```tsx
import {
  ActionBar,
  ActionBarTrigger,
  ActionBarContent,
  ActionBarValue,
  ActionBarBody,
  ActionBarSeparator,
  ActionBarClose,
} from "@rs/ui-action-bar";

<ActionBar positioning={{ placement: "bottom-end", gutter: "24px" }}>
  <ActionBarTrigger>Select items</ActionBarTrigger>
  <ActionBarContent aria-label="Selected items">
    <ActionBarValue count={3} />
    <ActionBarBody>
      <button type="button">Archive</button>
      <ActionBarSeparator />
      <button type="button">Delete</button>
    </ActionBarBody>
    <ActionBarClose>Dismiss</ActionBarClose>
  </ActionBarContent>
</ActionBar>;
```

Use `open` and `onOpenChange` for controlled state, or `defaultOpen` for
uncontrolled state. Content portals to the document body, lazy mounts and
unmounts on exit by default. `closeOnEscape={false}` opts out of Escape
handling. Arrow keys wrap between controls, Home/End jump to the ends, and
editable fields keep their own arrow keys. Label the toolbar with `aria-label`
or `aria-labelledby`.

`ActionBarValue` renders a styled semantic `output`, so count updates are
announced as a polite live status without an extra wrapper.

## Styles

Import Tailwind CSS, `@rs/design-system/base.css` and a design-system theme in
the consuming app. Let Tailwind scan this package and its badge and separator
dependencies. The showcase app's shared `@source` line already does so. No
package stylesheet is required. Semantic popover, foreground, border, secondary
and radius tokens and upstream `action-bar-*` slots are retained.

## Scripts

- `pnpm run build`: bundle with tsdown
- `pnpm run test`: run browser behavior tests with Vitest
