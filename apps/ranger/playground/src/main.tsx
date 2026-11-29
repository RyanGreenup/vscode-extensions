import { render } from "@solidjs/web";

import { App } from "./app";
// oxlint-disable-next-line import/no-unassigned-import
import "./style.css";

const root = document.querySelector("#root");
if (root === null) {
  throw new Error("Missing Ranger playground root");
}
// oxlint-disable-next-line vitest/require-hook -- standalone browser entry, not a test
render(() => <App />, root);
