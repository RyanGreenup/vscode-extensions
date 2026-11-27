// The messages between the extension and the page in its webview. Both sides
// import this one object: the page directly, the extension through the
// package's "./protocol" export. @ryangreenup/webview-channel types every
// send and request from it, and validates what arrives with these schemas.
//
// zod/mini keeps the page bundle small; any Standard Schema library works.

import { defineProtocol } from "@ryangreenup/webview-channel";
import { z } from "zod/mini";

const counterProtocol = defineProtocol({
  // What the extension receives from the page.
  host: {
    events: { focus: z.object({ focused: z.boolean() }) },
    requests: {},
  },
  // What the page receives from the extension.
  webview: {
    events: { reset: z.undefined() },
    requests: { getCount: { params: z.undefined(), result: z.number() } },
  },
});

/** What the page keeps with the webview's setState, across reloads. */
interface PageState {
  readonly count: number;
}

/**
 * Read the saved page state, falling back to a zero count.
 *
 * @param value - What getState returned; undefined on the first load.
 * @returns The page state.
 */
const toPageState = (value: unknown): PageState =>
  typeof value === "object" &&
  value !== null &&
  "count" in value &&
  typeof value.count === "number"
    ? { count: value.count }
    : { count: 0 };

export { counterProtocol, type PageState, toPageState };
