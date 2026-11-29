import { describe, expect, it, vi } from "vitest";

import { bonusesOf, CharClass, classOf } from "./scoring";

vi.setConfig({ testTimeout: 5000 });

describe("classOf", () => {
  it.each([
    ["a", CharClass.Lower],
    ["Z", CharClass.Upper],
    ["7", CharClass.Number],
    ["/", CharClass.Delimiter],
    ["-", CharClass.NonWord],
    [" ", CharClass.White],
    ["é", CharClass.Lower],
    ["Ä", CharClass.Upper],
  ])("puts %j in class %i", (char, expected) => {
    expect(classOf(char)).toBe(expected);
  });
});

describe("bonusesOf", () => {
  it("rewards the start of names, words and camel humps", () => {
    // a/bc-dE1
    expect([...bonusesOf("a/bc-dE1")]).toStrictEqual([
      10, 8, 10, 0, 8, 8, 7, 7,
    ]);
  });
});
