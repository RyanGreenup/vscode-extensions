import { render } from "@solidjs/web";

import { App } from "./app";
// oxlint-disable-next-line import/no-unassigned-import
import "./style.css";

const root = document.querySelector("#app");
if (root !== null) {
  render(() => <App />, root);
}
