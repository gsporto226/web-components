import { expect, test } from "vitest";
import { defineNav, type Node } from "./core.js";

const nodes: Node[] = [
  { kind: "group", id: "main", label: "Main", children: [
    { kind: "list", id: "projects", label: "Projects", icon: "folder", perm: "projects:read", source: null, toggleOnly: true,
      item: { kind: "page", id: "project", path: "projects/:project", label: "", icon: "folder", param: "project", chips: "Sections",
        children: [{ kind: "page", id: "runs", path: "projects/:project/runs", label: "Runs", icon: "runs" },
          { kind: "page", id: "settings", path: "projects/:project/settings", label: "Settings", icon: "sliders" }] } },
    { kind: "page", id: "registry", path: "registry", label: "Registry", icon: "box", children: [
      { kind: "page", id: "reg-settings", path: "registry/settings", label: "Settings", icon: "sliders" },
      { kind: "page", id: "repo", path: "registry/*", label: "", icon: "box" }] },
  ] },
  { kind: "group", id: "me", label: "Me", children: [{ kind: "page", id: "me", path: "/settings", label: "Settings", icon: "user" }] },
];
const nav = defineNav({ nodes, base: "/orgs/:org" });

test("href fills params under the base; absolute paths skip it; a missing param gives undefined", () => {
  expect(nav.href("projects/:project/runs", { org: "acme", project: "p1" })).toBe("/orgs/acme/projects/p1/runs");
  expect(nav.href("/settings", {})).toBe("/settings");
  expect(nav.href("projects/:project", { org: "acme" })).toBeUndefined();
});

test("match walks the chain, items included, static children before splats", () => {
  const m = nav.match("/orgs/acme/projects/p1/settings")!;
  expect(m.steps.map((s) => s.id)).toEqual(["main", "projects", "project", "settings"]);
  expect(m.params).toEqual({ org: "acme", project: "p1" });
  expect(nav.match("/orgs/acme/registry/settings")!.steps.at(-1)!.id).toBe("reg-settings");
  expect(nav.match("/orgs/acme/registry/a/b")!.params["*"]).toBe("a/b");
  expect(nav.match("/nowhere")).toBeUndefined();
});

test("landing: a page with chips shows its first section", () => {
  expect(nav.landing("/orgs/acme/projects/p1")).toBe("/orgs/acme/projects/p1/runs");
  expect(nav.landing("/orgs/acme/registry")).toBe("/orgs/acme/registry");
  expect(nav.items.map((i) => i.id)).toEqual(["project"]);
});
