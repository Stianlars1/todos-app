import { expect, it } from "vitest";

import { initials } from "./initials";

const email = "kari@example.test";

it("takes the first letter of each name", () => {
  expect(initials({ firstName: "kari", lastName: "Nordmann", email })).toBe(
    "KN",
  );
});

it("keeps letters outside ASCII whole", () => {
  expect(initials({ firstName: " åse", lastName: "Ærlig-Ås", email })).toBe(
    "ÅÆ",
  );
  expect(initials({ firstName: "😀 Smile", lastName: "", email })).toBe("😀");
});

it("falls back on the e-mail address, and on nothing", () => {
  expect(initials({ firstName: " ", lastName: "", email })).toBe("K");
  expect(initials({ firstName: "", lastName: "", email: "" })).toBe("");
});
