// NavTree: the desktop sidebar, rendered from the map by one recursive Row.
// Behaves like VS Code's explorer: compact full-width rows, a guide line per depth, the chevron as a
// suffix (or a count on counted lists, which load up front; lazy lists load while open). A branch's
// label navigates and expands it (collapses it when already the current page); toggle-only rows
// only toggle. A list's "+" (its create perm) opens the adapter's renderCreate. Closing a branch closes the branches under it.
// Keyboard: Up/Down move, Home/End jump, Right expands or enters, Left collapses or goes to the parent, Enter
// activates. ARIA tree: role tree/treeitem/group, aria-level, aria-expanded, and
// a roving tabindex (one row tabbable). Items with a state worth a look carry a dot (node `status`).
// Open branch rows stick to the top while their children scroll (VS Code sticky scroll, layout.css).
// Styling contract (README): .wc-nav-* classes; state in aria-current, aria-expanded and data-* (open, depth, kind,
// match, in-match, status). The package draws no look: the app styles these.
// Open state: the user's toggle (persisted in localStorage under the adapter's storageKey), else open while the URL is inside
// the branch (on the active trail); groups default open.
// Search (SearchField above the tree, id "tree-search"; the app may focus it from a shortcut): while a
// query is set every branch outside a match reads as open, so every rendered label is searchable: groups, pages,
// anchors and the items of loaded lists (a lazy list only if that row was already open; it is not fetched for
// search). Matching is fuzzy (the query's characters in order, any case). Rows mark data-match and highlight the matched characters; layout.css (.wc-nav-tree[data-searching]) hides
// branches with no match below them, so a match shows with its ancestor path. A match and everything under it
// (data-in-match) keep their stored open state (unless a match renders below them: then they open) and stay shown, so a match's children are navigable (VS Code's
// explorer filter). The stored open state is untouched by the query, so clearing restores it. Down/Enter go from the input into the results.
// A page's anchors are its children too: each links to the page with #anchor, marked while that section
// is in view (the page writes it to the hash), filtered by the same `visible` rule as the page.
import { SearchField, Input } from "react-aria-components";
import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { useNav } from "./context.js";
import { useActiveOf } from "./trail.js";
import { isHidden, isItem, keyOf, labelOf, visible, type Badge as NodeBadge, type Can, type Entity, type ListNode, type Node, type PageNode, type Params, type Status } from "./core.js";

// Depth: how deep a row sits, for its indent and the guide lines (CSS --depth).
const Depth = createContext(0);
type TreeState = { q: string; can: Can; stored: (k: string) => boolean; toggle: (k: string) => void };
// fuzzy: the label's indices matching the query's characters in order (any case), or null.
const fuzzy = (q: string, text: string) => {
  const t = text.toLowerCase(), at: number[] = [];
  for (const c of q.toLowerCase()) { const i = t.indexOf(c, (at.at(-1) ?? -1) + 1); if (i < 0) return null; at.push(i); }
  return at;
};
// Hi: the label with the matched characters marked (runs of them in one mark); data-match goes on the row that renders it.
function Hi({ text }: { text: string }) {
  const { q } = useContext(Tree);
  const at = new Set(q ? fuzzy(q, text) : []);
  const parts: ReactNode[] = [];
  for (let i = 0; i < text.length;) {
    let j = i; const on = at.has(i);
    while (j < text.length && at.has(j) === on) j++;
    parts.push(on ? <mark key={i}>{text.slice(i, j)}</mark> : text.slice(i, j)); i = j;
  }
  useReport(at.size > 0);
  return <span>{parts}</span>;
}
// Below: tells the enclosing branches that a match renders under them (returns the undo); useReport reports one.
const Below = createContext<() => () => void>(() => () => {});
function useReport(on: boolean) {
  const report = useContext(Below);
  useLayoutEffect(() => (on ? report() : undefined), [on, report]);
}
const hit = (q: string, text: string) => (q && !!fuzzy(q, text)) || undefined;
const Tree = createContext<TreeState>(null!);
// InMatch: a row sits under a match (or is one): it keeps its stored open state and stays shown while searching.
const InMatch = createContext(false);
// useOpen: a branch's open state; while searching, open when a match renders below it, else open unless it is
// or sits under a match (then its stored state). While searching its children always render (hidden when closed),
// so matches below a closed branch can report (below).
function useOpen(k: string, label: string) {
  const t = useContext(Tree), under = useContext(InMatch) || !!hit(t.q, label), parent = useContext(Below);
  const [n, setN] = useState(0);
  const below = useCallback(() => { setN((x) => x + 1); const undo = parent(); return () => { setN((x) => x - 1); undo(); }; }, [parent]);
  return { open: t.q ? n > 0 || !under || t.stored(k) : t.stored(k), under, below };
}

// Branch: a row with a disclosure toggle at its right end; its children render while open.
function Branch({ open, under, below, onToggle, label, children, link, counted, count, add }: { open: boolean; under: boolean; below: () => () => void; onToggle: () => void; label: string; children: ReactNode; link: ReactNode; counted?: boolean; count?: number; add?: ReactNode }) {
  const depth = useContext(Depth) + 1;
  const { Icon } = useNav();
  return (
    <div className="wc-nav-branch" data-in-match={useContext(Tree).q && under ? "" : undefined}>
      <div className="wc-nav-row" data-open={open}
        onClick={(e) => { const a = (e.target as Element).closest("a"); if (a && (!open || a.getAttribute("aria-current") === "page")) onToggle(); }}>
        {link}
        {counted && count !== undefined && <span className="wc-nav-count" aria-hidden="true">{count}</span>}
        <button type="button" className="wc-nav-toggle" hidden={counted} tabIndex={-1} aria-label={label} aria-expanded={open} onClick={onToggle}>
          {!counted && <Icon name={open ? "chevron-down" : "chevron-right"} size={14} />}
        </button>
        {add}
      </div>
      {(open || !!useContext(Tree).q) && <div className="wc-nav-children" role="group" aria-label={label} hidden={!open} data-depth={depth} style={{ "--depth": depth } as CSSProperties}>
        <Depth.Provider value={depth}><InMatch.Provider value={under}><Below.Provider value={below}>{children}</Below.Provider></InMatch.Provider></Depth.Provider></div>}
    </div>
  );
}

// RowLink: a row's own link; top-level rows in body text, nested ones as tree leaves (entities mono);
// a toggle-only row is a button-like anchor.
function RowLink({ node, k, to, label, mono, badge, expanded, dot, at }: { node: PageNode | ListNode; k: string; to?: string; label: string; mono: boolean; badge?: ReactNode; expanded?: boolean; dot?: Status; at?: boolean }) {
  const { toggle, q } = useContext(Tree);
  const { Icon } = useNav();
  const m = hit(q, label);
  const depth = useContext(Depth);
  const icon = <Icon name={(expanded && node.iconOpen) || node.icon} size={!depth ? 16 : depth < 3 ? 15 : 14} />;
  const aria = { role: "treeitem", "aria-level": depth + 2, "aria-expanded": expanded, "data-row": "", "data-match": m, "data-depth": depth, "data-kind": node.kind === "list" ? "list" : mono ? "item" : "page", className: "wc-nav-link", title: label };
  const mark = dot && <i className="wc-nav-status" data-status={dot.dot} role="img" aria-label={dot.label} title={dot.label} />;
  if (node.toggleOnly || !to) return <a {...aria} tabIndex={0} onClick={(e) => { e.stopPropagation(); toggle(k); }}>{icon}<Hi text={label} />{mark}</a>;
  // at: the parent opens this tab (index) or a tab marks itself (the parent): the sidebar marks the tab, never the parent.
  if (at !== undefined) return <Link to={to} aria-current={at ? "page" : undefined} {...aria}>{icon}<Hi text={label} />{badge && <>{" "}{badge}</>}{mark}</Link>;
  return <NavLink to={to} end={node.end} {...aria}>{icon}<Hi text={label} />{badge && <>{" "}{badge}</>}{mark}</NavLink>;
}

function Rows({ nodes, parent, params, entity }: { nodes: Node[]; parent: string; params: Params; entity?: Entity }) {
  return <>{nodes.map((n) => <Row key={n.id} node={n} parent={parent} params={params} entity={entity} />)}</>;
}

function Row({ node, parent, params, entity }: { node: Node; parent: string; params: Params; entity?: Entity }) {
  const t = useContext(Tree);
  const { Icon } = useNav();
  const k = keyOf(parent, node, params);
  const { open, under, below } = useOpen(k, node.kind === "group" ? node.label : "");
  if (node.kind === "group") return <div className="wc-nav-group" data-in-match={t.q && under ? "" : undefined}>
    <button type="button" className="wc-nav-group-header" role="treeitem" aria-level={1} data-row="" data-match={hit(t.q, node.label)} data-open={open} aria-expanded={open} onClick={() => t.toggle(k)}>
      <Hi text={node.label} /><Icon name={open ? "chevron-down" : "chevron-right"} size={14} />
    </button>
    {(open || !!t.q) && (() => { const rows = <InMatch.Provider value={under}><Below.Provider value={below}><Rows nodes={node.children} parent={k} params={params} entity={entity} /></Below.Provider></InMatch.Provider>; return open ? rows : <div hidden>{rows}</div>; })()}
  </div>;
  if (isHidden(node) || (node.perm && !t.can(node.perm, !node.strict))) return null;
  return node.kind === "list" ? <ListRow node={node} k={k} params={params} entity={entity} /> : <PageRow node={node} k={k} params={params} entity={entity} />;
}

function PageRow({ node, k, params, entity }: { node: PageNode; k: string; params: Params; entity?: Entity }) {
  const t = useContext(Tree);
  const { nav, Icon } = useNav();
  const { pathname, hash } = useLocation();
  const badge = node.badge && (!node.badge.perm || t.can(node.badge.perm)) && <Badge badge={node.badge} params={params} />;
  const to = node.path ? nav.href(node.path, params) : undefined;
  const label = labelOf(node, entity) ?? "";
  const depth = useContext(Depth);
  const kids = (node.children ?? []).filter((c) => !isHidden(c));
  const anchors = node.anchors ? visible(node.anchors, { can: t.can, entity }) : [];
  const dot = isItem(node) && entity ? node.status?.(entity) : undefined;
  const { open, under, below } = useOpen(k, label);
  const parentTo = node.index && to ? to.slice(0, to.lastIndexOf("/")) : undefined;
  const at = kids.some((c) => c.kind === "page" && c.index) ? false : parentTo ? pathname === parentTo || pathname === to || pathname.startsWith(to + "/") : undefined;
  const link = <RowLink node={node} k={k} to={to} label={label} mono={isItem(node)} badge={badge} dot={dot} at={at} expanded={kids.length || anchors.length ? open : undefined} />;
  if (!kids.length && !anchors.length) return link;
  return <Branch label={label} open={open} under={under} below={below} onToggle={() => t.toggle(k)} link={link}>
    <Rows nodes={kids} parent={k} params={params} entity={entity} />
    {anchors.map((a, i) => {
      const on = pathname === to && (hash ? hash === "#" + a.id : i === 0);
      return <Link key={a.id} to={`${to}#${a.id}`} className="wc-nav-link" data-kind="anchor" data-depth={depth + 1} aria-current={on ? "location" : undefined} title={a.label} role="treeitem" aria-level={depth + 3} data-row="" data-match={hit(t.q, a.label)}>
        <Icon name={a.icon} size={14} /><Hi text={a.label} /></Link>;
    })}
  </Branch>;
}

// Badge: a page's count (runs awaiting approval, actions to confirm), shown when there are some.
function Badge({ badge, params }: { badge: NodeBadge; params: Params }) {
  const n = useNav().useBadge?.(badge.source, params);
  return !!n && <span className="wc-nav-badge" title={badge.title}>{n}</span>;
}

// ListRow: a row whose children are its loaded entities (each rendered as the list's item node), then its static children.
function ListRow({ node, k, params, entity }: { node: ListNode; k: string; params: Params; entity?: Entity }) {
  const t = useContext(Tree);
  const { nav, Icon, useRows, renderCreate } = useNav();
  const navigate = useNavigate();
  const { open, under, below } = useOpen(k, node.label as string);
  const rows = useRows(node.source, params, t.can(node.perm) && (!node.lazy || t.stored(k)));
  const [creating, setCreating] = useState(false);
  const { item, create } = node;
  const valueOf = (e: Entity) => item.value?.(e) ?? e.id;
  const created = (id: string) => { setCreating(false); const to = item.path && nav.href(item.path, { ...params, [item.param]: id }); if (to) navigate(to); };
  const add = create && renderCreate && t.can(create.perm) && <button type="button" className="wc-nav-add" aria-label={create.label} title={create.label} onClick={() => setCreating(true)}><Icon name="plus" /></button>;
  return <>
    <Branch label={node.label as string} counted={node.count} count={rows?.length} open={open} under={under} below={below} onToggle={() => t.toggle(k)} add={add}
      link={<RowLink node={node} k={k} to={node.path && nav.href(node.path, params)} label={node.label as string} mono={false} expanded={open} />}>
      {rows?.map((e) => <Row key={valueOf(e)} node={item} parent={k} params={{ ...params, [item.param]: valueOf(e) }} entity={e} />)}
      <Rows nodes={node.children ?? []} parent={k} params={params} entity={entity} />
    </Branch>
    {creating && renderCreate?.({ list: node, params, entity, close: () => setCreating(false), created })}
  </>;
}

// Keyboard navigation over the visible rows (links and group headers carry data-row).
function onTreeKey(e: KeyboardEvent<HTMLDivElement>) {
  const searching = e.currentTarget.hasAttribute("data-searching"); // search hides rows (CSS); only then measure
  const rows = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-row]")].filter((r) => !searching || r.getClientRects().length);
  const el = document.activeElement as HTMLElement, i = rows.indexOf(el);
  if (i < 0) return;
  const holder = el.matches("button") ? el : el.closest<HTMLElement>(".wc-nav-row");
  const open = holder?.dataset.open; // "true" | "false" | undefined (leaf)
  const toggle = () => (el.matches("button") ? el : holder!.querySelector<HTMLElement>(".wc-nav-toggle"))!.click();
  const go = (r?: HTMLElement) => r?.focus();
  switch (e.key) {
    case "ArrowDown": go(rows[i + 1]); break;
    case "Home": go(rows[0]); break;
    case "End": go(rows[rows.length - 1]); break;
    case "ArrowUp": go(rows[i - 1] ?? document.getElementById(e.currentTarget.dataset.search ?? "") ?? undefined); break;
    case "ArrowRight": if (open === "false") toggle(); else if (open === "true") go(rows[i + 1]); else return; break;
    case "Enter": if (el.matches("a:not([href])")) el.click(); else return; break;
    case "ArrowLeft":
      if (open === "true") toggle();
      else go(el.closest(".wc-nav-children")?.previousElementSibling?.querySelector<HTMLElement>("[data-row]")
        ?? rows.slice(0, i).reverse().find((r) => r.matches(".wc-nav-group-header")));
      break;
    default: return;
  }
  e.preventDefault();
}

// NavTree: the sidebar. searchId: the search input's id (the app may focus it from a shortcut).
export function NavTree({ searchId = "tree-search", placeholder = "Search ( / )" }: { searchId?: string; placeholder?: string }) {
  const { nav, params, can, storageKey, useActive, Icon } = useNav();
  const { steps } = useActiveOf(useActive());
  const tree = useRef<HTMLDivElement>(null);
  // Roving tabindex: one row in the tab order (the focused one, else the current page, else the first).
  const rove = (cur?: Element | null) => {
    const rows = [...tree.current?.querySelectorAll<HTMLElement>("[data-row]") ?? []];
    const pick = rows.find((r) => r === cur) ?? rows.find((r) => r === document.activeElement) ?? rows.find((r) => r.matches("[aria-current=page]")) ?? rows[0];
    for (const r of rows) r.tabIndex = r === pick ? 0 : -1;
  };
  useLayoutEffect(() => rove());
  const active = new Set(steps.map((s) => s.key));
  const [toggled, setToggled] = useState<Record<string, boolean>>(() => { try { return JSON.parse((storageKey && localStorage.getItem(storageKey)) || "{}"); } catch { return {}; } });
  const [q, setQ] = useState("");
  const stored = (k: string) => toggled[k] ?? (active.has(k) || k.split("/").length === 2); // "/group": a group, open by default
  // Closing a branch closes every branch under it too, so reopening shows its children collapsed.
  const toggle = (k: string) => {
    const opening = !stored(k), next = { ...toggled, [k]: opening };
    if (!opening) for (const d of [...Object.keys(toggled), ...active]) if (d.startsWith(k + "/")) next[d] = false;
    setToggled(next); if (storageKey) localStorage.setItem(storageKey, JSON.stringify(next));
  };
  return (
    <Tree.Provider value={{ q: q.trim(), can, stored, toggle }}>
      <div className="wc-nav-search-box"><SearchField aria-label="Search navigation" className="wc-nav-search" value={q} onChange={setQ}
        onKeyDown={(e) => {
          const first = tree.current?.querySelector<HTMLElement>(q.trim() ? "[data-match]" : "[data-row]");
          if (e.key === "ArrowDown") { e.preventDefault(); first?.focus(); }
          if (e.key === "Enter" && q.trim()) first?.click();
        }}>
        <Icon name="search" size={15} /><Input id={searchId} placeholder={placeholder} />
      </SearchField></div>
      <div className="wc-nav-tree" role="tree" aria-label="Navigation" ref={tree} data-searching={q.trim() ? "" : undefined} data-search={searchId}
        onFocus={(e) => { if ((e.target as Element).matches("[data-row]")) rove(e.target); }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && q) { setQ(""); document.getElementById(searchId)?.focus(); }
          else onTreeKey(e);
        }}><Rows nodes={nav.nodes} parent="" params={params} /></div>
    </Tree.Provider>
  );
}
