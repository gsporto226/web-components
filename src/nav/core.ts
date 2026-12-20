// core: the navigation map's types and pure functions. No React, no data layer.
//
// Design choices:
// - One typed tree describes every navigational surface (sidebar, mobile drawer, breadcrumbs, section chips,
//   in-page sections). Surfaces read it; none keeps its own list of links.
// - The app's data layer stays outside: a list's `source`, an item's `source` and a badge's `source` are opaque
//   here (the type parameter D); the NavProvider adapter turns them into rows, entities and counts.
// - Paths are react-router patterns under `base` (e.g. "/orgs/:org"); an absolute path ("/settings") skips the base.
//   The base's params are ordinary params, so a scope (an org, a workspace) is just one more param.
import { matchPath } from "react-router";

export type Entity = { id: string } & Record<string, unknown>;
export type Params = Record<string, string | undefined>;
// Can: a permission check; whileLoading is the answer while permissions still load.
export type Can = (permission: string, whileLoading?: boolean) => boolean;
// Ctx: what a visibility rule sees; entity is the nearest loaded item (a project's settings see the project).
export type Ctx = { can: Can; entity?: Entity };
export type Rule = (c: Ctx) => boolean;
// Status: an item's sidebar dot; only states worth a look get one. `dot` is the CSS tone (data-dot).
export type Status = { dot: string; label: string };
// NavData: the app's opaque loader descriptors.
export type NavData = { list?: unknown; item?: unknown; badge?: unknown };

export type Badge<D extends NavData = NavData> = { title: string; perm?: string; source: D["badge"] };
export type Anchor<I extends string = string> = { id: string; label: string; icon: I; show?: Rule };
export type PageNode<I extends string = string, D extends NavData = NavData> = {
  kind: "page"; id: string; path?: string;
  label: string | ((e: Entity) => string);
  icon: I; iconOpen?: I;
  perm?: string;         // shown while permissions load; strict: only once they say yes
  strict?: boolean;
  end?: boolean;         // the sidebar link is active on its exact URL only
  toggleOnly?: boolean;  // the sidebar row toggles instead of navigating
  hidden?: boolean;      // in breadcrumbs, not in the sidebar
  index?: boolean;       // the tab its parent's own URL opens: the sidebar marks it there, not the parent
  ownHeader?: boolean;   // draws its own back link and title (the app's mobile frame adds none)
  chips?: string;        // its child pages show as section chips on their pages; the chip row's label
  badge?: Badge<D>;
  status?: (e: Entity) => Status | undefined;
  anchors?: readonly Anchor<I>[];
  children?: Node<I, D>[];
};
// ItemNode: the page node a list renders per entity.
export type ItemNode<I extends string = string, D extends NavData = NavData> = PageNode<I, D> & {
  param: string;                                   // the path param the entity fills
  value?: (e: Entity) => string;                   // its value (default: e.id)
  source?: D["item"];                              // loads one entity (breadcrumb label); absent: the param is the label
  parent?: (e: Entity) => Record<string, string>;  // params the entity names (a stack's project)
};
export type ListNode<I extends string = string, D extends NavData = NavData> = Omit<PageNode<I, D>, "kind" | "children"> & {
  kind: "list"; perm: string;
  source: D["list"];
  count?: boolean;  // the row shows the item count instead of a chevron (loads up front)
  lazy?: boolean;   // loads only while open
  create?: { perm: string; label: string; what: string };
  item: ItemNode<I, D>;
  children?: Node<I, D>[]; // static rows after the items
};
export type GroupNode<I extends string = string, D extends NavData = NavData> = { kind: "group"; id: string; label: string; children: Node<I, D>[] };
export type Node<I extends string = string, D extends NavData = NavData> = GroupNode<I, D> | PageNode<I, D> | ListNode<I, D>;

// visible: the anchors this caller sees (the sidebar and the page filter with the same rule).
export const visible = <A extends Anchor>(list: readonly A[], c: Ctx) => list.filter((a) => !a.show || a.show(c));
export const isItem = <I extends string, D extends NavData>(n: Node<I, D>): n is ItemNode<I, D> => "param" in n;
export const isHidden = (n: Node<any, any>) => n.kind === "page" && !!n.hidden;
export const labelOf = (n: PageNode<any, any> | ListNode<any, any>, e?: Entity) => typeof n.label === "string" ? n.label : e ? n.label(e) : undefined;
// keyOf: a node's stable key under its parent's (open state, active trail): ids, items by their value.
export const keyOf = (parent: string, n: Node<any, any>, params: Params) => parent + "/" + (isItem(n) ? params[n.param] : n.id);
const kids = <I extends string, D extends NavData>(n: Node<I, D>): Node<I, D>[] => [...(n.children ?? []), ...(n.kind === "list" ? [n.item] : [])];

export type Nav<I extends string = string, D extends NavData = NavData> = ReturnType<typeof defineNav<I, D>>;

// defineNav: the map plus its helpers, bound to the base pattern.
export function defineNav<I extends string, D extends NavData>({ nodes, base = "" }: { nodes: Node<I, D>[]; base?: string }) {
  const full = (path: string) => path.startsWith("/") ? path : base + "/" + path;
  // items: every item template, parents before children (a stack after its project).
  const items: ItemNode<I, D>[] = [];
  const collect = (ns: Node<I, D>[]): void => { for (const n of ns) { if (isItem(n)) items.push(n); collect(kids(n)); } };
  collect(nodes);

  // href: the node's URL, undefined while a param is unknown.
  const href = (path: string, params: Params) => {
    let missing = false;
    const p = full(path).replace(/:(\w+)|\*/g, (_, k?: string) => params[k ?? "*"] ?? ((missing = true), ""));
    return missing ? undefined : p;
  };
  // match: the chain of nodes (groups included) down to the one whose path is the URL, and its params.
  // Static children win over an item template (registry/settings over registry/*).
  const match = (pathname: string): { steps: Node<I, D>[]; params: Params } | undefined => {
    const walk = (ns: Node<I, D>[], chain: Node<I, D>[]): ReturnType<typeof match> => {
      for (const n of ns) {
        const c = [...chain, n];
        const r = walk(kids(n), c);
        if (r) return r;
        const m = n.kind !== "group" && n.path ? matchPath({ path: full(n.path), end: true }, pathname) : null;
        if (m && Object.values(m.params).every(Boolean)) return { steps: c, params: m.params }; // a splat needs a value
      }
    };
    return walk(nodes, []);
  };
  // firstSection: a page with chips opens on its first visible child page.
  const firstSection = (n?: Node<I, D>) => n?.kind === "page" && n.chips ? n.children?.find((c): c is PageNode<I, D> => c.kind === "page" && !c.hidden) : undefined;
  // landing: the screen a URL shows (a page with chips shows its first section); any other URL shows itself.
  const landing = (path: string) => {
    const m = match(path), first = firstSection(m?.steps[m.steps.length - 1]);
    return (first?.path && m && href(first.path, m.params)) || path;
  };
  // paths: every node path as a full pattern (for a test that each one has a route).
  const paths = () => { const out: string[] = []; const w = (ns: Node<I, D>[]) => { for (const n of ns) { if (n.kind !== "group" && n.path) out.push(full(n.path)); w(kids(n)); } }; w(nodes); return out; };
  return { nodes, base, items, href, match, landing, firstSection, paths };
}
