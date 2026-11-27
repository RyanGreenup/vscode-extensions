# `@ryangreenup/editor-layout`

Read, animate and restore the VS Code editor layout: the tree of editor groups
that the `vscode.getEditorLayout` and `vscode.setEditorLayout` commands
exchange. The package never imports `vscode`, so all of it runs in plain unit
tests.

## Grow a group, then put everything back

`whileFocused` notes the layout, animates one editor group until it fills the
editor area, runs a body, and then animates back to the noted layout. The
restore runs however the body ends, including when it throws.

```ts
import {
  createLayoutFocuser,
  vsCodeLayoutHost,
} from "@ryangreenup/editor-layout";
import * as vscode from "vscode";

const focuser = createLayoutFocuser({
  host: vsCodeLayoutHost(vscode, () => 200), // animation length in ms
});

const leafIndex = vscode.window.tabGroups.all.indexOf(
  vscode.window.tabGroups.activeTabGroup,
);
const { end, value } = await focuser.whileFocused(leafIndex, async () => {
  // The group is grown here. Return when the user is done, for example
  // when a "close" command resolves a promise.
  return "answer";
});
// end is "restored", or "unrestorable" when groups were opened or closed in
// the meantime: the noted layout would bring the old groups back.
```

For a dialog that stays open across commands, make the body wait for a dismiss
signal. `apps/webview-example/extension/src/vscode/counter-dialog.ts` does this.

Options:

- `share`: the share of each split the group takes, from 0 to 1. The default, 1,
  shrinks the other groups to the smallest size VS Code allows.
- `animator`: a custom animator, for example one on a fake clock in tests.

## Pure functions

- `focusLeaf`: grow one group at every level of the tree. The share is capped at
  0.99, because VS Code mishandles a group size of 0.
- `lerpLayout`: blend two layouts of the same shape. `sameLayoutShape` checks
  the shape.
- `leafRatio` and `withLeafRatio`: read and set a group's share of its parent
  split.
- `easeInOutCubic`, `lerp`, `clamp`, `nextPreset`: numeric helpers.

## Animator

`createAnimator` runs one animation at a time. A new run cancels the previous
one. Time comes in through a `Clock` port, so tests can drive an animation with
a fake clock.

## Leaf order

Groups are counted depth first, which is the order of
`vscode.window.tabGroups.all`. So the index of a tab group in that list is its
`leafIndex`.
