import type { JSX } from "@solidjs/web";
import type { ParentProps } from "solid-js";

import { createContext, useContext } from "solid-js";

import type { RangerController } from "./controller/controller-type";
import type { CreateRangerControllerOptions } from "./controller/options";

import { createRangerController } from "./controller/create-controller";

/**
 * The controller of the nearest `RangerProvider`. Default-less: a store
 * needs its provider, and `useContext` throws without one.
 */
const RangerContext = createContext<RangerController>();

interface RangerProviderProps extends ParentProps {
  /**
   * The options of the controller. Read once, when the provider is made:
   * pass accessors for the values that change.
   */
  options: CreateRangerControllerOptions;
  /** Receives the controller, for a host that drives the browser itself. */
  onController?: ((controller: RangerController) => void) | undefined;
}

/**
 * Provides a ranger controller to the component tree.
 *
 * The controller is made here, not at module scope, so each provider has
 * its own store, and it lives as long as the provider: its key listener
 * and effects are owned by it.
 */
function RangerProvider(props: RangerProviderProps): JSX.Element {
  /*
   * Made before the JSX: `value={createRangerController(...)}` compiles to
   * a getter, which would make a controller each time the prop is read.
   */
  // oxlint-disable-next-line solid/reactivity -- read once, see the props
  const controller = createRangerController(props.options);
  // oxlint-disable-next-line solid/reactivity -- the controller is made once, so the host is told once
  props.onController?.(controller);
  return <RangerContext value={controller}>{props.children}</RangerContext>;
}

/**
 * The controller of the nearest `RangerProvider`.
 *
 * Read the store through `state`, and change it only through the actions:
 *
 * ```tsx
 * const MarkedCount = () => {
 *   const ranger = useRanger();
 *   return <span>{ranger.markedIds().length} marked</span>;
 * };
 *
 * const Row = (props: { id: string }) => {
 *   const ranger = useRanger();
 *   // Tracks this one id: marking another row does not run it again
 *   return <li data-marked={ranger.state.marked[props.id] ? "" : undefined} />;
 * };
 * ```
 *
 * ## Throws
 *
 * Throws when there is no `RangerProvider` above the caller.
 * @returns The controller.
 */
function useRanger(): RangerController {
  return useContext(RangerContext);
}

export { RangerProvider, useRanger };
export type { RangerProviderProps };
