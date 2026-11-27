# `@ryangreenup/webview-channel`

Typed, validated messages between a VS Code extension and its webviews. Declare
a protocol once, import it on both sides, and every `send`, `on`, `request` and
`handle` is checked at compile time. Every incoming payload is validated at
runtime.

Schemas are [Standard Schema](https://standardschema.dev) objects, so zod
(including `zod/mini`), valibot and arktype all work. The package itself has no
runtime dependencies and never imports `vscode`.

## Declare a protocol

Each side lists what it **receives**: fire-and-forget `events`, and `requests`
that it answers. A schema that accepts `undefined` makes the payload optional
when sending.

```ts
// protocol.ts, imported by both the extension and the page
import { defineProtocol } from "@ryangreenup/webview-channel";
import { z } from "zod/mini";

export const counterProtocol = defineProtocol({
  host: {
    // The page sends these to the extension.
    events: { focus: z.object({ focused: z.boolean() }) },
    requests: {},
  },
  webview: {
    // The extension sends these to the page.
    events: { reset: z.undefined() },
    requests: { getCount: { params: z.undefined(), result: z.number() } },
  },
});
```

The base tsconfig of this repo sets `isolatedDeclarations`, which rejects an
exported constant with an inferred type. Turn it off in the package that holds
the protocol if that package emits no declarations (an app), or give the
constant an explicit type.

## Extension side

Create the channel once. Attach each webview when VS Code resolves it, and
detach when it is disposed. Sends and requests made while no page is ready are
queued until the page calls `ready()`.

```ts
import {
  createHostChannel,
  webviewTransport,
} from "@ryangreenup/webview-channel";

const channel = createHostChannel(counterProtocol);
channel.on("focus", ({ focused }) => {
  /* focused: boolean */
});

// In resolveWebviewView:
channel.attach(webviewTransport(view.webview));
view.onDidDispose(() => channel.detach());

channel.send("reset");
const count = await channel.request("getCount"); // number
```

## Page side

```ts
import {
  createWebviewChannel,
  vsCodeApiTransport,
} from "@ryangreenup/webview-channel";

const channel = createWebviewChannel(
  counterProtocol,
  vsCodeApiTransport(acquireVsCodeApi(), globalThis),
);
channel.on("reset", () => setCount(0));
channel.handle("getCount", () => count);
channel.ready(); // after the handlers: releases the extension's queue
channel.send("focus", { focused: true });
```

## Behaviour

- **Validation.** An incoming event or request whose payload fails its schema is
  dropped and reported to `onError` (default: `console.error`). A request result
  that fails its schema rejects the request with a `ChannelError`.
- **Errors.** A request handler that throws rejects the caller's promise with
  the error message. So does a request with no handler.
- **Timeouts.** A request rejects after `timeoutMs` (default 10 seconds),
  including one still queued because no page is ready.
- **Detach.** `detach()` rejects the requests waiting for an answer. Queued
  events stay queued for the next webview.
- **Wire format.** Each message is an envelope tagged `webview-channel`, so
  other traffic on the same webview is ignored.

## Testing

`createTransportPair()` returns two joined transports that deliver
asynchronously, as a real webview does. Attach a host channel to one end and
give the other to the page to test both sides together without VS Code.

## Scripts

```sh
pnpm --filter @ryangreenup/webview-channel test
pnpm --filter @ryangreenup/webview-channel test:coverage
```
