/** The values that differ each time the page is written. */
interface PageAssets {
  /** The webview's `cspSource`: the origin its local resources load from. */
  readonly cspSource: string;
  /** A fresh random value that lets the one script tag run. */
  readonly nonce: string;
  /** The webview URI of the built webview.js. */
  readonly scriptUri: string;
  /** The webview URI of the built webview.css. */
  readonly styleUri: string;
  /** The document title, which the page shows as the name of the top. */
  readonly title: string;
}

const ESCAPES: Readonly<Record<string, string>> = {
  '"': "&quot;",
  "&": "&amp;",
  "'": "&#39;",
  "<": "&lt;",
  ">": "&gt;",
};

/**
 * Escape text for HTML.
 *
 * @param text - The text.
 * @returns The text with markup characters escaped.
 */
const escapeHtml = (text: string): string =>
  text.replaceAll(/["&'<>]/gu, (char) => ESCAPES[char] ?? char);

/**
 * Write the HTML of the webview. It only links the script and stylesheet that
 * the web package builds; the page itself is rendered by SolidJS. The content
 * security policy lets nothing load but those two files.
 *
 * @param assets - The URIs, CSP source, nonce and title of this webview.
 * @returns The HTML document.
 */
const pageHtml = (assets: PageAssets): string =>
  [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8" />',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${assets.cspSource}; img-src ${assets.cspSource} data:; font-src ${assets.cspSource}; script-src 'nonce-${assets.nonce}';" />`,
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    `<title>${escapeHtml(assets.title)}</title>`,
    `<link rel="stylesheet" href="${assets.styleUri}" />`,
    "</head>",
    "<body>",
    '<div id="root"></div>',
    `<script type="module" nonce="${assets.nonce}" src="${assets.scriptUri}"></script>`,
    "</body>",
    "</html>",
  ].join("\n");

export { escapeHtml, type PageAssets, pageHtml };
