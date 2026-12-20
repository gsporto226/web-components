import { expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { Breadcrumb } from "./Breadcrumb.js";

test("Breadcrumb links each ancestor and marks the leaf aria-current", () => {
  render(<MemoryRouter><Breadcrumb items={[{ label: "Projects", to: "/orgs/a" }, { label: "platform", to: "/orgs/a/projects/p1", mono: true }, { label: "Stacks" }]} /></MemoryRouter>);
  const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
  expect(within(nav).getByRole("link", { name: "Projects" }).getAttribute("href")).toBe("/orgs/a");
  expect(within(nav).getByRole("link", { name: "platform" }).dataset.kind).toBe("item");
  expect(within(nav).getByText("Stacks").getAttribute("aria-current")).toBe("page");
  expect(within(nav).queryByRole("link", { name: "Stacks" })).toBeNull();
});
