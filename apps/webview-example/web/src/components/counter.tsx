import type { JSX } from "@solidjs/web";

/** Props of {@link Counter}. */
interface CounterProps {
  readonly count: number;
  readonly onIncrement: () => void;
}

/**
 * A button that shows a count and asks for it to go up when clicked.
 *
 * @param props - The count to show and the click handler.
 * @returns The button.
 */
function Counter(props: CounterProps): JSX.Element {
  return (
    <button
      class="increment"
      onClick={() => {
        props.onIncrement();
      }}
      type="button"
    >
      Clicks: {props.count}
    </button>
  );
}

export { Counter, type CounterProps };
