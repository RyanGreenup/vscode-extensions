# @rs/ui-tabs

Keyboard-accessible SolidJS tabs built on Ark UI and styled with semantic
design-system tokens. Requires SolidJS 1.9.12 or later.

## Usage

Add `"@rs/ui-tabs": "workspace:*"` to your workspace app's dependencies.

```tsx
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@rs/ui-tabs";

<Tabs defaultValue="account">
  <TabsList>
    <TabsTrigger value="account">Account</TabsTrigger>
    <TabsTrigger value="security">Security</TabsTrigger>
    <TabsTrigger disabled value="billing">
      Billing
    </TabsTrigger>
  </TabsList>
  <TabsContent value="account">Account settings</TabsContent>
  <TabsContent value="security">Security settings</TabsContent>
</Tabs>;
```

Trigger and panel `value` props must match. Use `defaultValue` for uncontrolled
selection or `value` and `onValueChange` for controlled selection. The callback
receives `{ value: string }`. Disabled triggers cannot be selected. Arrow keys
move focus and, by default, activate the next enabled tab. Set
`activationMode="manual"` to activate with Enter or Space instead.

## Variants and panel lifetime

- `TabsList variant="default"` renders a filled active indicator.
- `TabsList variant="line"` renders a line indicator. `"underline"` is also
  accepted and normalizes to `"line"`.
- `Tabs orientation="vertical"` stacks triggers and uses vertical arrow keys.
- Panels mount lazily and unmount when inactive by default. Set
  `lazyMount={false}` and `unmountOnExit={false}` on `Tabs` to preserve panel
  contents, including uncontrolled inputs, across tab changes.

`TabsList` renders its indicator automatically. Place all parts inside `Tabs` or
`TabsRootProvider`; they require the root context.

## Public API

Exports `Tabs`, `TabsProps`, `TabsList`, `TabsListProps`, `TabsTrigger`,
`TabsContent`, `TabsRootProvider`, `TabsContext`, `useTabs` and
`useTabsContext`. The provider accepts the `useTabs` accessor as `value`; the
remaining component props are the underlying Ark props.

The upstream slots remain `tabs`, `tabs-list`, `tabs-trigger`, `tabs-content`
and `tab-indicator`. The indicator retains Zag's measurement and
motion-reduction custom properties.

## Styles

Load Tailwind CSS v4 and the design system in your application's stylesheet:

```css
@import "tailwindcss";
@import "@rs/design-system/base.css";
@import "@rs/design-system/themes/shadcn.css";
```

Include this package's source in Tailwind's source scan. The monorepo showcase
app app already scans `packages/ui`. There is no package-specific stylesheet.
Colors, radius utilities and data-slot theme overrides follow the active theme.
