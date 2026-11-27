import type { JSX } from "@solidjs/web";

const callHandler = <T, E extends Event>(
  handler: JSX.EventHandlerUnion<T, E> | undefined,
  event: E & { currentTarget: T; target: Element },
): void => {
  if (typeof handler === "function") {
    handler(event);
  } else if (handler !== undefined) {
    handler[0](handler[1], event);
  }
};

const TOOLBAR_ITEMS =
  "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])";

const toolbarIndex = (
  key: string,
  options: { index: number; length: number; forward: number },
): number | undefined => {
  switch (key) {
    case "ArrowRight": {
      return options.index + options.forward;
    }
    case "ArrowLeft": {
      return options.index - options.forward;
    }
    case "Home": {
      return 0;
    }
    case "End": {
      return options.length - 1;
    }
    default: {
      return undefined;
    }
  }
};

const focusToolbarItem = (
  event: KeyboardEvent & { currentTarget: HTMLDivElement; target: Element },
): void => {
  const { target } = event;
  if (
    !(target instanceof HTMLElement) ||
    target.closest("input, select, textarea, [contenteditable]") !== null
  ) {
    return;
  }
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(TOOLBAR_ITEMS),
  ];
  const index = items.indexOf(target);
  if (index === -1) {
    return;
  }
  const forward =
    getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
  const next = toolbarIndex(event.key, {
    index,
    length: items.length,
    forward,
  });
  if (next === undefined) {
    return;
  }
  event.preventDefault();
  items[(next + items.length) % items.length]?.focus();
};

export { callHandler, focusToolbarItem };
