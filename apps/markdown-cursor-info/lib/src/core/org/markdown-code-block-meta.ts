// The key=value pairs on a fence's info string.
//
// CommonMark says nothing about the info string beyond "the first word is the
// language". Everything after it is `node.meta` in mdast, one uninterpreted
// string, and every tool that wants structure there invents its own reading of
// it. This is ours, and it is deliberately the smallest one that can express
// what ./markdown-code-block-output.ts needs:
//
//     ```js id=greet
//     ```text output-of=greet stream=stdout
//     ```python id="my block" hidden
//
// Unrecognised entries are preserved rather than dropped, because the info
// string belongs to the author. A block carrying somebody else's metadata must
// come back out of a round trip with it intact.

/** A parsed info string. A bare flag with no `=` is `true` rather than the empty string. */
type Meta = Map<string, string | true>;

/** The value of one entry: the quoted text unescaped, the bare text, or `true` for a bare flag. */
function entryValue(
  quoted: string | undefined,
  bare: string | undefined,
): string | true {
  if (quoted !== undefined) {
    return quoted.replaceAll(/\\(?<char>.)/gu, "$<char>");
  }
  return bare ?? true;
}

/**
 * Splits an info string into its entries.
 *
 * Values may be double-quoted to contain spaces, and a quoted value may contain
 * an escaped quote. A malformed string is not an error: this runs on whatever
 * the author has typed so far, including mid-keystroke, so the rule is to
 * salvage what parses and ignore the rest.
 */
function parse_meta(meta: string | null | undefined): Meta {
  const entries: Meta = new Map();
  if (meta === null || meta === undefined) {
    return entries;
  }

  // One entry: a key, then optionally `=` and either a quoted or a bare value.
  const pattern =
    /(?<key>[^\s=]+)(?:=(?:"(?<quoted>(?:[^"\\]|\\.)*)"|(?<bare>[^\s]*)))?/gu;

  for (const match of meta.matchAll(pattern)) {
    const { key, quoted, bare } = match.groups ?? {};
    if (key !== undefined) {
      entries.set(key, entryValue(quoted, bare));
    }
  }

  return entries;
}

/** The string value of `key`, or nothing. A bare flag is not a value, so it reads as absent. */
function meta_string(meta: Meta, key: string): string | undefined {
  const found = meta.get(key);
  return typeof found === "string" ? found : undefined;
}

/** One `key=value` entry, quoted when the value needs it. The inverse of `parse_meta`. */
function meta_entry(key: string, value: string | true): string {
  if (value === true) {
    return key;
  }
  if (value === "") {
    return `${key}=""`;
  }
  if (/[\s"\\]/u.test(value)) {
    const escaped = value.replaceAll(/(?<char>[\\"])/gu, String.raw`\$<char>`);
    return `${key}="${escaped}"`;
  }
  return `${key}=${value}`;
}

/** A whole info string, language first. Entries keep the order they were given in. */
function format_info_string(
  lang: string,
  entries: Iterable<[string, string | true]>,
): string {
  const parts = [lang];
  for (const [key, value] of entries) {
    parts.push(meta_entry(key, value));
  }
  return parts.join(" ");
}

export { format_info_string, meta_entry, meta_string, parse_meta };
export type { Meta };
