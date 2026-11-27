# @rs/ui-alert

Composable semantic status messages with theme-driven variants.

```tsx
import { Alert, AlertTitle, AlertDescription, AlertAction } from "@rs/ui-alert";

<Alert variant="success">
  <AlertTitle>Saved</AlertTitle>
  <AlertDescription>Your settings are up to date.</AlertDescription>
  <AlertAction>
    <button type="button">Details</button>
  </AlertAction>
</Alert>;
```

Variants are default, destructive, info, success, and warning. The root defaults
to role="alert"; override role for nonurgent status messages. Exports
alertVariants and AlertProps for consumer composition.

Requires SolidJS and Tailwind CSS v4 with `@rs/design-system/base.css` and a
theme. Public `data-slot` hooks are preserved for theme overrides.
