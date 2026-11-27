import { render } from "@solidjs/web";

import { createApp } from "./app";
import { acquireHost } from "./host";
// Vite emits the stylesheet as webview.css, which the extension links.
// oxlint-disable-next-line import/no-unassigned-import
import "./main.css";

const App = createApp(acquireHost());
const root = document.querySelector("#root");
if (root !== null) {
  render(() => <App />, root);
}
