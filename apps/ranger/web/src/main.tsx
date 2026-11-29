import { DevToolbar } from "@solidjs/start-devtools";
import { render } from "@solidjs/web";

import { createApp } from "./app";
import { acquireChannel } from "./host";
import { createPreviewChannel } from "./preview-host";
// Vite emits the stylesheet as webview.css, which the extension links.
// oxlint-disable-next-line import/no-unassigned-import
import "./main.css";

// The extension writes the name of the top folder as the document title.
const channel =
  import.meta.env.DEV && globalThis.acquireVsCodeApi === undefined
    ? createPreviewChannel()
    : acquireChannel();
const App = createApp(channel, {
  title: document.title === "" ? "Files" : document.title,
});
const root = document.querySelector("#root");
if (root !== null) {
  render(
    () =>
      import.meta.env.DEV ? (
        <DevToolbar>
          <App />
        </DevToolbar>
      ) : (
        <App />
      ),
    root,
  );
}
