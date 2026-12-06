import { describe, expect, it } from "vitest";
import { brief, busiestPeople, headline, isWaiting, plainText, type PrepItem } from "./home.js";

describe("brief", () => {
  it("keeps a short text whole", () => {
    expect(brief("One. Two.", 20)).toBe("One. Two.");
  });

  it("cuts a long text at its last whole sentence", () => {
    expect(brief("One here. Two here. Three here.", 22)).toBe("One here. Two here.");
  });

  it("cuts one long sentence at a word, with an ellipsis", () => {
    expect(brief("a very long sentence indeed", 12)).toBe("a very long…");
  });
});

const prepItem = (over: Partial<PrepItem>): PrepItem => ({
  number: "1",
  kind: "do",
  who: "Ben",
  people: ["Ben"],
  note: "",
  title: "",
  text: "x",
  ...over,
});

describe("isWaiting", () => {
  it("holds back FYI and parked items only", () => {
    expect(isWaiting(prepItem({ kind: "fyi" }))).toBe(true);
    expect(isWaiting(prepItem({ note: "parked with Redwater" }))).toBe(true);
    expect(isWaiting(prepItem({ note: "nearly done" }))).toBe(false);
    expect(isWaiting(prepItem({}))).toBe(false);
  });
});

describe("busiestPeople", () => {
  it("counts each person's items, most first, then by name", () => {
    const items = [
      prepItem({ people: ["Ben", "Tyler"] }),
      prepItem({ people: ["Jeff"] }),
      prepItem({ people: ["Ben"] }),
    ];
    expect(busiestPeople(items)).toEqual([
      { name: "Ben", count: 2 },
      { name: "Jeff", count: 1 },
      { name: "Tyler", count: 1 },
    ]);
  });
});

describe("plainText", () => {
  it("drops markdown for a one-line summary", () => {
    expect(plainText("[[Shaw|the halfling]]'s `x` **y** [site](https://a.b) [[Luci]]")).toBe(
      "the halfling's x y site Luci",
    );
  });

  it("drops the hashes of a quoted heading", () => {
    expect(plainText("fill the `## Working with` section")).toBe("fill the Working with section");
  });
});

describe("headline", () => {
  it("uses the bullet's bold headline, the whole text as the rest", () => {
    const item = prepItem({ title: "Spear sheet", text: "write **Kellan** the sheet" });
    expect(headline(item)).toEqual({ head: "Spear sheet", rest: "write Kellan the sheet" });
  });

  it("falls back to the first clause, capitalized", () => {
    expect(headline(prepItem({ text: "fill the power level; encounters run soft" }))).toEqual({
      head: "Fill the power level",
      rest: "encounters run soft",
    });
    expect(headline(prepItem({ text: "build the map: interior. And yard" }))).toEqual({
      head: "Build the map",
      rest: "interior. And yard",
    });
  });

  it("cuts a long first clause at a word, with an ellipsis", () => {
    expect(headline(prepItem({ text: "one two three four" }), 12)).toEqual({
      head: "One two…",
      rest: "",
    });
  });
});
