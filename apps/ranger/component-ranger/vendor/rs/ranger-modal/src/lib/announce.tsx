import type { JSX } from "@solidjs/web";

/* Live region (SPEC item 28): a headless screen-reader announcer. Two
 * visually hidden nodes (one polite, one assertive) let callers pick
 * urgency; `announce` clears then sets textContent so an identical
 * consecutive message still fires. Messages emitted before the region
 * mounts are buffered and flushed on the ref callback. */

/** How urgent an announcement is. */
type AnnounceTone = "polite" | "assertive";

/** Sends a message to the live region. The tone defaults to polite. */
type Announce = (message: string, tone?: AnnounceTone) => void;

/** The announce function and the region component that renders it. */
interface Announcer {
  announce: Announce;
  Region: () => JSX.Element;
}

const visuallyHiddenStyle: JSX.CSSProperties = {
  position: "absolute",
  width: "1px",
  height: "1px",
  padding: "0",
  margin: "-1px",
  overflow: "hidden",
  /*
   * `clip` is the deprecated half of the visually hidden recipe. It stays
   * because removing it changes the rendered style of the region.
   */
  // oxlint-disable-next-line typescript/no-deprecated -- see the comment above
  clip: "rect(0, 0, 0, 0)",
  "white-space": "nowrap",
  border: "0",
};

/**
 * Creates a headless screen reader announcer.
 * @returns The announce function and the region component to mount once.
 */
function createAnnouncer(): Announcer {
  const nodes: Record<AnnounceTone, HTMLElement | undefined> = {
    polite: undefined,
    assertive: undefined,
  };
  const pending: Record<AnnounceTone, string | undefined> = {
    polite: undefined,
    assertive: undefined,
  };

  const write = (tone: AnnounceTone, message: string): void => {
    const el = nodes[tone];
    if (el === undefined) {
      pending[tone] = message;
      return;
    }
    /* Clear then set: some readers skip a repeat of identical text. */
    el.textContent = "";
    el.textContent = message;
  };

  const announce = (message: string, tone: AnnounceTone = "polite"): void => {
    write(tone, message);
  };

  const attach =
    (tone: AnnounceTone) =>
    (el: HTMLElement): void => {
      nodes[tone] = el;
      if (pending[tone] !== undefined) {
        write(tone, pending[tone]);
        pending[tone] = undefined;
      }
    };

  const Region = (): JSX.Element => (
    <>
      <div
        data-part="live-region"
        data-tone="polite"
        aria-live="polite"
        aria-atomic="true"
        // The region is a plain hidden node that tests and consumers find by
        // its data attributes; an `output` element would change the DOM
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="status"
        style={visuallyHiddenStyle}
        ref={attach("polite")}
      />
      <div
        data-part="live-region"
        data-tone="assertive"
        aria-live="assertive"
        aria-atomic="true"
        role="alert"
        style={visuallyHiddenStyle}
        ref={attach("assertive")}
      />
    </>
  );

  return { announce, Region };
}

export { createAnnouncer };
export type { Announce, AnnounceTone, Announcer };
