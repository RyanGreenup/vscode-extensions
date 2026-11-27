import { fireEvent, render } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";

import { Counter } from "./counter";

vi.setConfig({ testTimeout: 5000 });

describe("<Counter />", () => {
  it("shows the count", () => {
    const screen = render(() => (
      <Counter count={3} onIncrement={vi.fn<() => void>()} />
    ));

    expect(screen.getByRole("button").textContent).toBe("Clicks: 3");
  });

  it("asks for an increment on click", () => {
    const onIncrement = vi.fn<() => void>();
    const screen = render(() => (
      <Counter count={0} onIncrement={onIncrement} />
    ));

    fireEvent.click(screen.getByRole("button"));

    expect(onIncrement).toHaveBeenCalledOnce();
  });
});
