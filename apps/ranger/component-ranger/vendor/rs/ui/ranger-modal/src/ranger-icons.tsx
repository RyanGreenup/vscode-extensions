import type { JSX } from "@solidjs/web";
import type { ParentProps } from "solid-js";

import ArrowUpDown from "@lucide/solid/icons/arrow-up-down";
import Check from "@lucide/solid/icons/check";
import ChevronLeft from "@lucide/solid/icons/chevron-left";
import ChevronRight from "@lucide/solid/icons/chevron-right";
import FileText from "@lucide/solid/icons/file-text";
import Folder from "@lucide/solid/icons/folder";
import Link from "@lucide/solid/icons/link";
import LoaderCircle from "@lucide/solid/icons/loader-circle";
import Plus from "@lucide/solid/icons/plus";
import Scissors from "@lucide/solid/icons/scissors";
import Trash from "@lucide/solid/icons/trash";
import TriangleAlert from "@lucide/solid/icons/triangle-exclamation-point";
import X from "@lucide/solid/icons/x";
import { createContext, createMemo, useContext } from "solid-js";

/** The icon slots of the modal. Each one can be replaced through `icons`. */
interface RangerIcons {
  /** The button that goes up one level. */
  back: () => JSX.Element;
  /** Marks a folder row as one that can be entered. */
  chevron: () => JSX.Element;
  /** The close button and the button that clears the marks. */
  close: () => JSX.Element;
  /** Marks a row that is cut and waits for a paste. */
  cut: () => JSX.Element;
  /** A column that failed to load. */
  error: () => JSX.Element;
  folder: () => JSX.Element;
  /** A related note in the preview. */
  link: () => JSX.Element;
  /** A column that is loading. */
  loading: () => JSX.Element;
  /** Marks a row that is selected for a bulk action. */
  mark: () => JSX.Element;
  note: () => JSX.Element;
  /** The sort control in the filter bar. */
  sort: () => JSX.Element;
  /** The button that opens a tab. */
  tab: () => JSX.Element;
  /** The button that closes a tab. */
  tabClose: () => JSX.Element;
  /** The delete confirmations. */
  warning: () => JSX.Element;
}

const defaultIcons: RangerIcons = {
  back: () => <ChevronLeft aria-hidden="true" />,
  chevron: () => <ChevronRight aria-hidden="true" />,
  close: () => <X aria-hidden="true" />,
  cut: () => <Scissors aria-hidden="true" />,
  error: () => <TriangleAlert aria-hidden="true" />,
  folder: () => <Folder aria-hidden="true" />,
  link: () => <Link aria-hidden="true" />,
  loading: () => (
    <LoaderCircle
      aria-hidden="true"
      class="animate-spin motion-reduce:animate-none"
    />
  ),
  mark: () => <Check aria-hidden="true" />,
  note: () => <FileText aria-hidden="true" />,
  sort: () => <ArrowUpDown aria-hidden="true" />,
  tab: () => <Plus aria-hidden="true" />,
  tabClose: () => <X aria-hidden="true" />,
  warning: () => <Trash aria-hidden="true" />,
};

/**
 * Fills the icon slots a consumer left out with the default icons.
 * @param icons The slots the consumer replaced.
 * @returns Every slot.
 */
const resolveIcons = (
  icons: Partial<RangerIcons> | undefined,
): RangerIcons => ({
  ...defaultIcons,
  ...icons,
});

/** The icons of the nearest `RangerIconsProvider`. */
const RangerIconsContext = createContext<RangerIcons>();

interface RangerIconsProviderProps extends ParentProps {
  /** Replaces icons. The slots left out keep their default icon. */
  icons: Partial<RangerIcons> | undefined;
}

/**
 * Provides the icons of the modal to the component tree.
 *
 * Each slot of the value is a getter over the resolved icons, so a host that
 * changes `icons` later is seen by every reader, and a reader writes
 * `icons.folder()` as it would with a plain object.
 */
function RangerIconsProvider(props: RangerIconsProviderProps): JSX.Element {
  const resolved = createMemo(() => resolveIcons(props.icons));
  /*
   * Made before the JSX: an inline object in `value=` compiles to a getter,
   * which would make a new object each time the prop is read.
   */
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
  return (
    <RangerIconsContext value={icons}>{props.children}</RangerIconsContext>
  );
}

/**
 * The icons of the nearest `RangerIconsProvider`.
 *
 * ## Throws
 *
 * Throws when there is no `RangerIconsProvider` above the caller.
 * @returns Every icon slot.
 */
function useRangerIcons(): RangerIcons {
  return useContext(RangerIconsContext);
}

export { RangerIconsProvider, resolveIcons, useRangerIcons };
export type { RangerIcons, RangerIconsProviderProps };
