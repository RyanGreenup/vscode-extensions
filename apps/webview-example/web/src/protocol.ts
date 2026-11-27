// The messages between the extension and the page in its webview. Both sides
// import this file: the page directly, the extension through the package's
// "./protocol" export. postMessage carries no types, so each side checks what
// it receives with the guards below.

/** A message from the extension to the page. */
interface ToWebview {
  readonly type: "reset";
}

/** A message from the page to the extension. */
type FromWebview =
  | { readonly type: "ready" }
  | { readonly type: "focus"; readonly focused: boolean };

/** What the page keeps with the webview's setState, across reloads. */
interface PageState {
  readonly count: number;
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null;

/**
 * Check that a message came from the extension.
 *
 * @param value - The `data` of a message event.
 * @returns Whether the value is a {@link ToWebview}.
 */
const isToWebview = (value: unknown): value is ToWebview =>
  isRecord(value) && value["type"] === "reset";

/**
 * Check that a message came from the page.
 *
 * @param value - The message that the webview received.
 * @returns Whether the value is a {@link FromWebview}.
 */
const isFromWebview = (value: unknown): value is FromWebview =>
  isRecord(value) &&
  (value["type"] === "ready" ||
    (value["type"] === "focus" && typeof value["focused"] === "boolean"));

/**
 * Read the saved page state, falling back to a zero count.
 *
 * @param value - What getState returned; undefined on the first load.
 * @returns The page state.
 */
const toPageState = (value: unknown): PageState =>
  isRecord(value) && typeof value["count"] === "number"
    ? { count: value["count"] }
    : { count: 0 };

export {
  type FromWebview,
  isFromWebview,
  isToWebview,
  type PageState,
  toPageState,
  type ToWebview,
};
