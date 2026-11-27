import type { JSX } from "@solidjs/web";
import type { ParentProps } from "solid-js";

import {
  createContext,
  createEffect,
  createSignal,
  useContext,
} from "solid-js";

interface ActionBarPositioning {
  gutter?: string;
  placement?: "bottom" | "bottom-start" | "bottom-end";
}

interface ActionBarProps {
  closeOnEscape?: boolean;
  defaultOpen?: boolean;
  lazyMount?: boolean;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  positioning?: ActionBarPositioning;
  unmountOnExit?: boolean;
}

interface ActionBarContextValue {
  isOpen: boolean;
  lazyMount: boolean;
  onClose: () => void;
  onOpen: () => void;
  positioning: Required<ActionBarPositioning>;
  unmountOnExit: boolean;
}

// oxlint-disable-next-line unicorn/no-null -- A context with no default throws before the hook can explain the mistake.
const ActionBarContext = createContext<ActionBarContextValue | null>(null);

const ActionBar = (props: ParentProps<ActionBarProps>): JSX.Element => {
  const [internalOpen, setInternalOpen] = createSignal(
    () => props.defaultOpen ?? false,
  );
  const isOpen = (): boolean => props.open ?? internalOpen();
  const handleClose = (): void => {
    if (props.open === undefined) {
      setInternalOpen(false);
    }
    props.onOpenChange?.(false);
  };
  const handleOpen = (): void => {
    if (props.open === undefined) {
      setInternalOpen(true);
    }
    props.onOpenChange?.(true);
  };
  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && !event.defaultPrevented) {
      event.preventDefault();
      handleClose();
    }
  };
  createEffect(
    () => isOpen() && (props.closeOnEscape ?? true),
    (listening): (() => void) | undefined => {
      if (!listening) {
        return undefined;
      }
      globalThis.addEventListener("keydown", handleKeyDown);
      return () => {
        globalThis.removeEventListener("keydown", handleKeyDown);
      };
    },
  );
  return (
    <ActionBarContext
      value={{
        get isOpen() {
          return isOpen();
        },
        get lazyMount() {
          return props.lazyMount ?? true;
        },
        onClose: handleClose,
        onOpen: handleOpen,
        get positioning() {
          return {
            gutter: "16px",
            placement: "bottom" as const,
            ...props.positioning,
          };
        },
        get unmountOnExit() {
          return props.unmountOnExit ?? true;
        },
      }}
    >
      {props.children}
    </ActionBarContext>
  );
};

const useActionBar = (): ActionBarContextValue => {
  const context = useContext(ActionBarContext);
  if (context === null) {
    throw new Error("Action bar parts must be used within an `ActionBar`.");
  }
  return context;
};

export {
  ActionBar,
  useActionBar,
  type ActionBarProps,
  type ActionBarPositioning,
};
