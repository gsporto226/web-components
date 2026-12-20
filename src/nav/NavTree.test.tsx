import { afterEach, expect, test } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { defineNav, type Node } from "./core.js";
import { NavProvider, type NavAdapter } from "./context.js";
import { NavTree } from "./NavTree.js";

const nodes: Node[] = [{ kind: "group", id: "main", label: "Main", children: [
  { kind: "page", id: "runs", path: "runs", label: "Runs", icon: "runs" },
  { kind: "page", id: "costs", path: "costs", label: "Costs", icon: "coins", perm: "costs:read", strict: true },
  { kind: "list", id: "projects", label: "Projects", icon: "folder", perm: "p", toggleOnly: true, source: null,
    item: { kind: "page", id: "project", path: "projects/:project", label: (e) => String(e.name), icon: "folder", param: "project",
      status: (e) => e.failed ? { dot: "failed", label: "Failed" } : undefined } },
] }];
const adapter: NavAdapter = { nav: defineNav({ nodes, base: "/orgs/:org" }), params: { org: "a" }, can: (p) => p === "p",
  Icon: ({ name }) => <i data-icon={name} />, useRows: (_s, _p, on) => on ? [{ id: "p1", name: "alpha", failed: true }] : undefined,
  useActive: () => ({ params: {}, entities: {} }) };
afterEach(cleanup);
const tree = (at: string) => render(<MemoryRouter initialEntries={[at]}><NavProvider value={adapter}><NavTree /></NavProvider></MemoryRouter>);

test("the tree renders the contract: classes, aria-current, data-kind, data-status; a strict perm hides", () => {
  const { container } = tree("/orgs/a/runs");
  expect(screen.getByRole("treeitem", { name: "Runs" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("treeitem", { name: "Runs" }).className).toContain("wc-nav-link");
  expect(screen.queryByRole("treeitem", { name: "Costs" })).toBeNull();
  fireEvent.click(screen.getByRole("treeitem", { name: "Projects" }));
  const alpha = screen.getByRole("treeitem", { name: /alpha/ });
  expect(alpha.dataset.kind).toBe("item");
  expect(alpha.querySelector(".wc-nav-status")?.getAttribute("data-status")).toBe("failed");
  expect(container.querySelector(".wc-nav-tree")?.hasAttribute("data-searching")).toBe(false);
});

test("search marks the tree and its matches", () => {
  const { container } = tree("/orgs/a/runs");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "rn" } });
  expect(container.querySelector(".wc-nav-tree")?.hasAttribute("data-searching")).toBe(true);
  expect(screen.getByRole("treeitem", { name: "Runs" }).hasAttribute("data-match")).toBe(true);
});
