/** The values that differ each time the page is written. */
export interface PageAssets {
  /** The webview's `cspSource`: the origin its local resources load from. */
  readonly cspSource: string;
  /** A fresh random value that lets the one script tag run. */
  readonly nonce: string;
  /** The webview URI of the built webview.js. */
  readonly scriptUri: string;
  /** The webview URI of the built webview.css. */
  readonly styleUri: string;
}

/**
 * Write the HTML of the webview. It only links the script and stylesheet that
 * the web package builds; the page itself is rendered by SolidJS. The content
 * security policy lets nothing load but those two files.
 *
 * @param assets - The URIs, CSP source and nonce of this webview.
 * @returns The HTML document.
 */
export const pageHtml = (assets: PageAssets): string =>
  [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8" />',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${assets.cspSource}; img-src ${assets.cspSource} data:; font-src ${assets.cspSource}; script-src 'nonce-${assets.nonce}';" />`,
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    `<link rel="stylesheet" href="${assets.styleUri}" />`,
    "</head>",
    "<body>",
    '<div id="root"></div>',
    `<script type="module" nonce="${assets.nonce}" src="${assets.scriptUri}"></script>`,
    "</body>",
    "</html>",
  ].join("\n");
