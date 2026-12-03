import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Button } from "./button";

describe("Button", () => {
  it("does not submit a form unless it is asked to", () => {
    render(<Button>Cancel</Button>);
    expect(
      screen.getByRole("button", { name: "Cancel" }).getAttribute("type"),
    ).toBe("button");
  });

  it("keeps an explicit type", () => {
    render(<Button type="submit">Save</Button>);
    expect(
      screen.getByRole("button", { name: "Save" }).getAttribute("type"),
    ).toBe("submit");
  });

  it("adds no type to the element it is merged into", () => {
    render(
      <Button asChild>
        <a href="https://example.com/">Go</a>
      </Button>,
    );
    expect(screen.getByRole("link", { name: "Go" }).hasAttribute("type")).toBe(
      false,
    );
  });
});
