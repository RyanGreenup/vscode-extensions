# @rs/design-system

The global CSS design system for Tailwind CSS v4. It is CSS only and has no
build step.

| File                | Purpose                                                                                                                            |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `base.css`          | The contract. Maps the theme variables onto Tailwind's theme and holds the shared variants, animations, utilities and base styles. |
| `themes/<name>.css` | A theme. Sets the variables of the contract (colours, font, radius ramp) for light and dark, then restyles components in its skin. |

Themes: `shadcn`, `chakra`, `john-holland`, `outlook`, `strapi`.

## Use

```css
@import "tailwindcss";
@import "@rs/design-system/base.css";
@import "@rs/design-system/themes/shadcn.css";
```

`shadcn` is declared on plain `:root`, so it applies with no further setup.
Every other theme is scoped to `:root[data-theme="<name>"]`. To build an app
with one of them, import it and set the attribute in the HTML:

```css
@import "@rs/design-system/themes/chakra.css";
```

```html
<html data-theme="chakra"></html>
```

Dark mode follows the OS setting (`prefers-color-scheme`), for the theme
variables and for Tailwind's `dark:` variant.

## Switching themes at run time

Nothing here does this yet, but the layout allows it without changes to the
package: import each theme that the user may pick, then set `data-theme` on the
root element from script. Themes win over the `shadcn` fallback on specificity,
so the import order of the themes does not matter.

## The styling contract

A theme changes how components look from global CSS alone. It may reach a
component in three ways. Use the first one that can do the job.

1. **Tokens.** The variables that `themes/shadcn.css` sets: `--primary`,
   `--muted`, `--radius`, `--theme-font` and the rest. A token changes every
   component that uses it.
2. **Component properties.** Custom properties that one component reads, with a
   token as the fallback, for example
   `bg-[var(--nav-item-active-bg,var(--muted))]`. A theme sets the property
   beside its tokens and needs no selector. Add a property to a component when a
   theme has to change one value of one state.
3. **Hooks.** Attributes that the markup keeps stable, used in the selectors of
   the skin:
   - `data-slot`, the name of a part (`tabs-trigger`, `listbox-item`,
     `toolbar`);
   - `data-button`, with `data-variant` and `data-size`, on every `Button`. A
     button that is the trigger of a tooltip or a menu takes that part's
     `data-slot`, so `data-button` is the hook that always holds;
   - state attributes: `data-selected`, `data-highlighted`, `data-state`,
     `data-dragging`, `data-unread`, `aria-current`, `aria-selected`,
     `aria-checked`.

A theme must not use anything else to find an element. These are banned in
`themes/*.css`, and `scripts/check-themes.mjs` (part of `pnpm run lint`) fails
on them:

- class names, which include Tailwind utilities (`.bg-primary`,
  `.group\/button`);
- chains from the document (`body > div > header`);
- positions (`:nth-child`);
- the text of an `aria-label`.

When a design change is too large for the three tiers, write a dedicated
component. The contract is the default, not a limit.

### The cascade

`base.css` declares one extra cascade layer, `theme-skin`, after Tailwind's
layers. A theme sets its tokens and component properties outside any layer and
puts every component rule in `theme-skin`:

```css
:root[data-theme="outlook"] {
  --primary: #0f6cbd;
  --nav-item-active-bg: var(--ol-selected);
}

@layer theme-skin {
  :root[data-theme="outlook"] {
    [data-slot="toolbar"] {
      box-shadow: var(--ol-shadow-4);
    }
  }
}
```

The layer order is `theme, base, components, utilities, theme-skin`, then
unlayered CSS. A skin rule outranks the utilities on a component, and plain app
CSS outside any layer outranks the skin. Import `base.css` after Tailwind and
before the themes for the order to hold.

### Component properties in use

| Property                                      | Read by                           | Fallback             |
| --------------------------------------------- | --------------------------------- | -------------------- |
| `--listbox-item-hover-bg`                     | `@rs/ui-listbox` item             | `--accent`           |
| `--listbox-item-selected-bg`                  | `@rs/ui-listbox` item             | `--accent`           |
| `--resizable-trigger-active-bg`               | `@rs/ui-resizable` resize trigger | `--border`           |
| `--app-shell-bg`                              | `app-shell`                       | `--background`       |
| `--app-header-bg`, `--app-header-fg`          | `app-header`                      | none, inherited      |
| `--app-header-h`                              | `app-header`                      | `3rem`               |
| `--app-rail-bg`                               | `app-rail`                        | a tint of `--muted`  |
| `--nav-item-hover-bg`, `--nav-item-active-bg` | `nav-item`                        | `--muted`            |
| `--nav-item-active-fg`                        | `nav-item`                        | inherited            |
| `--nav-item-active-weight`                    | `nav-item`                        | `500`                |
| `--nav-item-active-icon`                      | the icon of a `nav-item`          | `--muted-foreground` |
| `--mail-folders-bg`, `--mail-list-bg`         | panes of the mail example         | transparent          |
| `--mail-reading-bg`                           | reading pane of the mail example  | a tint of `--muted`  |
| `--day-planner-cobalt`, `--day-planner-moss`  | events of the planner example     | a fixed blue, green  |
| `--day-planner-ochre`                         | events of the planner example     | a fixed amber        |

### App chrome and slots without a package

`@rs/ui-app-shell` gives the frame of an app screen and its slots: `app-shell`,
`app-header`, `app-rail`, `toolbar` and `app-footer`. A theme that styles those
slots reskins every app built on the shell.

Some patterns inside the frame have no UI package yet. An app that builds one by
hand gives it the slot name below, and every theme then styles it.
`@rs/example-email-client` does so.

| Slot                                | Element                                                            |
| ----------------------------------- | ------------------------------------------------------------------ |
| `app-title`                         | The product name in the header                                     |
| `nav`, `nav-item`, `nav-item-count` | A list of destinations; the current item has `aria-current="page"` |

A slot named after one app (`mail-list`, `mail-message`, `mail-subject`,
`mail-row-unread`) belongs to a composite of that app. Keep such slots for parts
that have no general meaning.

### Check a theme in the browser

`scripts/theme-probe.mjs` loads the mail example from the showcase app with a
theme applied. It lists the skin rules that match no element, and compares the
computed styles of each landmark with the reference app the themes were designed
against:

```sh
pnpm --filter @rs/design-system run probe --theme outlook
pnpm --filter @rs/design-system run probe --theme strapi --reference none --all
```

Rules for overlays (tooltip, menu, dialog) match nothing while the overlay is
closed, so the probe lists them. That is expected. The Theme Matrix page of the
showcase app shows one demo under every theme at once.

## Why themes live in this package

A theme is only a set of values for the variables that `base.css` consumes, so
the two must change together. One package keeps them in step with no version
ranges to manage. Each theme is still its own file behind its own export, so an
app ships only the themes it imports. If a theme later needs its own assets or
licence (brand fonts, for example), move its file into a package of its own; the
import line in the app is the only thing that changes.

## Rules for a theme file

- Scope everything to `:root[data-theme="<name>"]`.
- Set every variable that `themes/shadcn.css` sets, for light and dark.
- Keep the tokens and component properties outside any cascade layer, and put
  every component rule in `@layer theme-skin`.
- Follow the styling contract above in every selector.
- Put variables with no shadcn equivalent behind a short prefix (`--ck-*`,
  `--st-*`) and use them only inside the theme.

## Shared utilities and component styles

`no-scrollbar` hides native scrollbar chrome while preserving scrolling.

`base.css` provides `scroll-fade` and its axis, edge, size and `none` variants.
The masks follow scroll progress when scroll timelines are supported and use
static edge fades otherwise. `scroll-fade-x`, `scroll-fade-s` and
`scroll-fade-e` follow the inline direction; `scroll-fade-l` and `scroll-fade-r`
stay physical.

The `shimmer` text utility derives its colours from `currentColor`. Its `color`,
`duration`, `spread`, `angle`, `once`, `reverse` and `none` variants control the
effect. Reduced motion restores ordinary text. Marquee animations accept
`--marquee-loop-count` and otherwise repeat indefinitely.

Keep component-specific tokens and structural rules in the component package's
stylesheet, not in the app or this shared contract. Declare overridable token
defaults in `@layer base` and use `prefers-color-scheme` for dark values. Import
those stylesheets after the design system. Preserve upstream `data-slot` names:
themes use them to restyle components.

Use existing semantic colours for state and brand styling. Literal colours are
appropriate for alpha masks, media surfaces and colour-selection controls when
changing them would change the component's meaning.

## Changes made to the vendored themes

- `var(--font-geist-sans)` became `"Geist"`. The variable came from the Next.js
  font loader in the source app and is not defined here; an undefined variable
  would have made the whole font stack invalid.
- The mail app section of each theme was rewritten against the hooks of the
  styling contract and folded into the skin. The selectors in the source app
  followed that app's markup (`body > div > header`, `:nth-child`, utility
  classes), which no other app shares.
- Component rules moved into the `theme-skin` layer. The source app imports its
  themes unlayered.
- Selectors follow the SolidJS packages: `menu-*` for `dropdown-menu-*`,
  `tab-indicator` for the `::after` of a tab, `tooltip-arrow`, `data-selected`
  for `data-active`, and `data-button` for the `group/button` class.
