# @rs/ui-input-group

Input group components for SolidJS that join an input with addons and buttons,
styled with Tailwind CSS.

```tsx
import SearchIcon from "@lucide/solid/icons/search";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@rs/ui-input-group";

<InputGroup>
  <InputGroupAddon>
    <SearchIcon />
  </InputGroupAddon>
  <InputGroupInput placeholder="Search" />
  <InputGroupAddon align="inline-end">
    <InputGroupButton>Go</InputGroupButton>
  </InputGroupAddon>
</InputGroup>;
```

## Parts

- `InputGroup`: the bordered row. `size` is `sm`, `md` (default) or `lg`.
- `InputGroupInput`, `InputGroupTextarea`: the control, an `Input` from
  `@rs/ui-input` or a `Textarea` from `@rs/ui-textarea` without its own border.
  The input takes the group's `size` unless it sets one.
- `InputGroupAddon`: holds text, icons or buttons. `align` is `inline-start`
  (default), `inline-end`, `block-start` or `block-end`. A click on the addon
  focuses the control; a click on a button inside it does not.
- `InputGroupButton`: a `Button` from `@rs/ui-button`, `ghost` by default, in
  size `xs` (default), `sm`, `icon-xs` or `icon-sm`.
- `InputGroupText`: muted text inside an addon.

The controls wrap Ark's `Field` parts, so a group inside a `Field` from
`@rs/ui-field` takes its label and its invalid state.

The consuming app must let Tailwind scan this package for class names. The
showcase app does this for every package under `packages/ui` with one `@source`
line in its stylesheet.

## Scripts

- `pnpm run build`: bundle with tsdown
- `pnpm run test`: run the browser tests with Vitest
