import { describe, expect, it } from "vitest";

import en from "../../messages/en.json";
import nb from "../../messages/nb.json";

function keys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  // An empty group counts as a key of its own kind, so `"X": {}` in one
  // catalog is seen, also against `"X": "text"` in the other.
  if (Object.keys(value).length === 0) return [`${prefix} (empty group)`];
  return Object.entries(value).flatMap(([key, child]) =>
    keys(child, prefix ? `${prefix}.${key}` : key),
  );
}

// Carried over from the old app, where the English text is missing. Remove the
// entry when the key is added to en.json (or dropped from nb.json).
const onlyInNorwegian = ["SettingsPage.security.password.savingChanges"];

describe("message catalogs", () => {
  it("have the same keys in English and Norwegian", () => {
    const english = new Set(keys(en));
    const norwegian = new Set(keys(nb));

    expect([...english].filter((key) => !norwegian.has(key))).toEqual([]);
    expect([...norwegian].filter((key) => !english.has(key))).toEqual(
      onlyInNorwegian,
    );
  });
});
