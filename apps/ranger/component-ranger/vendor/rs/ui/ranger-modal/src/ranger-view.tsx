import type { JSX } from "@solidjs/web";
import type { ParentProps } from "solid-js";

import { createContext, createMemo, useContext } from "solid-js";

import type { VaultFolder, VaultNode } from "../../../ranger-modal/src";
import type { RangerIcons } from "./ranger-icons";

import { ROOT_KEY, useRanger } from "../../../ranger-modal/src";
import { defaultIcons, resolveIcons } from "./ranger-icons";

/**
 * Wraps the preview pane so a selection change can be animated. With a
 * wrapper, the pane is made again for each selection, which gives the
 * wrapper something that enters and leaves.
 */
type RangerPreviewTransition = (props: {
  children: JSX.Element;
}) => JSX.Element;

/** What a host can set about how the modal is drawn. */
interface RangerViewSettings {
  /** Shows the tab bar with one tab too. */
  alwaysShowTabs?: boolean;
  /** Takes the place of the key hints in the footer. */
  footerHints?: () => JSX.Element;
  /** Replaces icons. The slots left out keep their default icon. */
  icons?: Partial<RangerIcons>;
  /**
   * Draws the preview pane in place of the built-in one. The pane still
   * scrolls with the preview keys.
   */
  preview?: (node: VaultNode | undefined) => JSX.Element;
  /** Wraps the preview pane so a selection change can be animated. */
  previewTransition?: RangerPreviewTransition;
  /**
   * The name of the root folder, and of the dialog.
   *
   * @default "Files"
   */
  title?: string;
}

/** The view settings with their defaults filled in, as the parts read them. */
interface RangerView {
  alwaysShowTabs: boolean;
  /**
   * The root crumb, then the folders down to the active column, so the
   * index of a crumb is the depth of its column.
   */
  crumbPath: VaultFolder[];
  footerHints: (() => JSX.Element) | undefined;
  /** Every icon slot. */
  icons: RangerIcons;
  preview: ((node: VaultNode | undefined) => JSX.Element) | undefined;
  previewTransition: RangerPreviewTransition | undefined;
  title: string;
}

const DEFAULT_TITLE = "Files";

/** The view settings of the nearest `RangerViewProvider`. */
const RangerViewContext = createContext<RangerView>();

interface RangerViewProviderProps extends ParentProps {
  /** The settings, which may change: the props of the modal as they are. */
  settings: RangerViewSettings;
}

/**
 * Provides the view settings of the modal to the component tree. It reads
 * the controller, so it goes inside the `RangerProvider`.
 *
 * Each member of the value is a getter over the settings, so a host that
 * changes one later is seen by every reader, and a reader writes
 * `view.title` or `view.icons.folder()` as it would with a plain object.
 */
function RangerViewProvider(props: RangerViewProviderProps): JSX.Element {
  const ranger = useRanger();
  const resolved = createMemo(() => resolveIcons(props.settings.icons));
  const icons = Object.defineProperties(
    {},
    Object.fromEntries(
      Object.keys(defaultIcons).map((slot) => [
        slot,
        {
          enumerable: true,
          get: () => resolved()[slot as keyof RangerIcons],
        },
      ]),
    ),
  ) as RangerIcons;
  const title = (): string => props.settings.title ?? DEFAULT_TITLE;
  const crumbPath = createMemo((): VaultFolder[] => [
    { id: ROOT_KEY, kind: "folder", name: title() },
    ...ranger.path(),
  ]);
  /*
   * Made before the JSX: an inline object in `value=` compiles to a getter,
   * which would make a new object each time the prop is read.
   */
  const view: RangerView = {
    get alwaysShowTabs() {
      return props.settings.alwaysShowTabs ?? false;
    },
    get crumbPath() {
      return crumbPath();
    },
    get footerHints() {
      return props.settings.footerHints;
    },
    icons,
    get preview() {
      return props.settings.preview;
    },
    get previewTransition() {
      return props.settings.previewTransition;
    },
    get title() {
      return title();
    },
  };
  return <RangerViewContext value={view}>{props.children}</RangerViewContext>;
}

/**
 * The view settings of the nearest `RangerViewProvider`.
 *
 * ## Throws
 *
 * Throws when there is no `RangerViewProvider` above the caller.
 * @returns The settings, with their defaults filled in.
 */
function useRangerView(): RangerView {
  return useContext(RangerViewContext);
}

/**
 * The icons of the nearest `RangerViewProvider`.
 *
 * ## Throws
 *
 * Throws when there is no `RangerViewProvider` above the caller.
 * @returns Every icon slot.
 */
function useRangerIcons(): RangerIcons {
  return useRangerView().icons;
}

export { RangerViewProvider, useRangerIcons, useRangerView };
export type {
  RangerPreviewTransition,
  RangerView,
  RangerViewProviderProps,
  RangerViewSettings,
};
