# @rs/ui-kbd

Display individual keys or ordered keyboard chords.

```tsx
import { Kbd, KbdGroup } from "@rs/ui-kbd";

<KbdGroup>
  <Kbd variant="outline">Ctrl</Kbd>
  <Kbd>K</Kbd>
</KbdGroup>;
```

## API

`Kbd` accepts native Ark keyboard element props and
`variant="default" | "outline"`. `KbdGroup` keeps chord order left-to-right even
inside RTL content; set `dir` to override it. Both retain native keyboard
semantics and semantic theme colors.

## Styling

Use Tailwind CSS v4 and a [design-system theme](../../design-system/README.md).
Include this package in Tailwind source scanning. No package stylesheet is
required. Upstream `data-slot` hooks are preserved for theme overrides.
