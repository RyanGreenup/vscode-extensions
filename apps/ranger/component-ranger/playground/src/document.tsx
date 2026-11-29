import type { JSX } from "@solidjs/web";
import type { ParentProps } from "solid-js";

import { HydrationScript } from "@solidjs/web";

/**
 * The document shell, in place of index.html. Start mode renders the app as
 * its children and injects the client entry into the head.
 *
 * @param props - The app, as children.
 * @returns The full html document.
 */
const Document = (props: ParentProps): JSX.Element => (
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta content="width=device-width, initial-scale=1" name="viewport" />
      <title>Ranger Modal Playground</title>
      <HydrationScript />
    </head>
    <body>{props.children}</body>
  </html>
);

// Start mode imports the document shell by its default export.
// oxlint-disable-next-line import/no-default-export
export default Document;
