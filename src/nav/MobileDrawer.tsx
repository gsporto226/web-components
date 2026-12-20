// MobileDrawer: the phone drawer, a drill-down over the map instead of the desktop tree.
//
// Design choices:
// - One level at a time: tapping a toggle-only row or a list slides into it, a row with a page opens it and its
//   chevron drills into its sub-pages; "Back" climbs. Rows are 48px (CSS), the touch minimum with room.
// - At the top level a card shows where you are (the trail), so the drawer doubles as orientation.
// - Search covers the pages (by label) and the items of counted lists reachable from the top (they load up front
//   anyway); a nested entity is found through its parent. Plain substring match, the phone has no keyboard to fuzz.
// - The app owns the frame: `head` (an org switcher, a close button), `foot` (profile, theme, sign out) and
//   `body`, which replaces the navigation while set (the org switcher's list). Opening and closing (a modal, swipe,
//   Escape) is the app's too.
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useNav, type CreateRequest } from "./context.js";
import { useCrumbs } from "./trail.js";
import { isHidden, isItem, labelOf, type Can, type Entity, type ListNode, type Node, type PageNode, type Params, type Status } from "./core.js";

type Level = { title: string; nodes: Node[]; params: Params; entity?: Entity; list?: ListNode };
const shown = (n: Node, can: Can) => n.kind === "group" || (!isHidden(n) && (!n.perm || can(n.perm, !n.strict)));
const subPages = (n: PageNode) => (n.children ?? []).filter((c) => !isHidden(c));

// DrawerRow: one 48px row; `to` navigates, `onDrill` slides into its level (a separate chevron when both).
export function DrawerRow({ icon, label, to, onDrill, mono, end, dot, count, accent }: { icon: string; label: string; to?: string; onDrill?: () => void; mono?: boolean; end?: ReactNode; dot?: Status; count?: number; accent?: boolean }) {
  const { Icon } = useNav();
  const body = <><Icon name={icon} size={20} /><span className="wc-nav-drawer-label">{label}</span>
    {dot && <i className="wc-nav-status" data-status={dot.dot} role="img" aria-label={dot.label} />}
    {count !== undefined && <span className="wc-nav-drawer-count">{count}</span>}{end}</>;
  return <li className="wc-nav-drawer-row" data-accent={accent || undefined} data-kind={mono ? "item" : undefined}>
    {to ? <Link to={to} className="wc-nav-drawer-main">{body}</Link> : <button type="button" className="wc-nav-drawer-main" onClick={onDrill}>{body}{onDrill && <Icon name="chevron-right" size={18} />}</button>}
    {to && onDrill && <button type="button" className="wc-nav-drawer-drill" aria-label={`${label}: sections`} onClick={onDrill}><Icon name="chevron-right" size={18} /></button>}
  </li>;
}

function Empty({ icon = "inbox", children }: { icon?: string; children: ReactNode }) {
  const { Icon } = useNav();
  return <li className="wc-nav-drawer-empty"><div><Icon name={icon} /><p>{children}</p></div></li>;
}

// NodeRow: one node at the current level.
function NodeRow({ node, params, entity, push }: { node: Node; params: Params; entity?: Entity; push: (l: Level) => void }) {
  const { nav, can, useRows } = useNav();
  const rows = useRows(node.kind === "list" ? node.source : undefined, params, node.kind === "list" && !!node.count && can(node.perm));
  if (node.kind === "group" || !shown(node, can)) return null;
  const label = labelOf(node, entity) ?? "";
  const to = node.path && !node.toggleOnly ? nav.href(node.path, params) : undefined;
  if (node.kind === "list") return <DrawerRow icon={node.icon} label={label} to={to} count={rows?.length}
    onDrill={() => push({ title: label, nodes: node.children ?? [], params, entity, list: node })} />;
  const kids = subPages(node);
  const drill = kids.length ? () => push({ title: label, nodes: kids, params, entity }) : undefined;
  const dot = isItem(node) && entity ? node.status?.(entity) : undefined;
  return <DrawerRow icon={node.icon} label={label} mono={isItem(node)} to={to} onDrill={drill} dot={dot} />;
}

// ListItems: a list level's loaded entities, after its "New …" row.
function ListItems({ level, push, onCreate }: { level: Level; push: (l: Level) => void; onCreate?: (r: CreateRequest) => void }) {
  const { can, useRows } = useNav();
  const node = level.list!;
  const rows = useRows(node.source, level.params, can(node.perm));
  const { item, create } = node;
  return <>
    {create && onCreate && can(create.perm) && <DrawerRow icon="plus" label={create.label} accent onDrill={() => onCreate({ list: node, params: level.params, entity: level.entity })} />}
    {rows?.map((e) => <NodeRow key={item.value?.(e) ?? e.id} node={item} params={{ ...level.params, [item.param]: item.value?.(e) ?? e.id }} entity={e} push={push} />)}
    {rows && !rows.length && <Empty>Nothing here yet.</Empty>}
  </>;
}

// searchable: the counted lists reachable without an entity (their params are the scope's).
const searchable = (ns: Node[]): ListNode[] => ns.flatMap((n) => n.kind === "group" ? searchable(n.children)
  : n.kind === "list" ? [...(n.count ? [n] : []), ...searchable(n.children ?? [])] : isItem(n) ? [] : searchable(n.children ?? []));

function Search({ q }: { q: string }) {
  const { nav, can, params, useRows } = useNav();
  const has = (s: string) => s.toLowerCase().includes(q.toLowerCase());
  const lists = searchable(nav.nodes);
  // The map is static, so the number of lists (and of hooks) never changes.
  const loaded = lists.map((l) => useRows(l.source, params, can(l.perm)));
  const pages: { icon: string; label: string; to: string }[] = [];
  const walk = (ns: Node[]) => { for (const n of ns) {
    if (n.kind === "group") { walk(n.children); continue; }
    if (isItem(n) || !shown(n, can)) continue;
    const to = n.path && nav.href(n.path, params);
    if (to && typeof n.label === "string" && has(n.label)) pages.push({ icon: n.icon, label: n.label, to });
    if (n.kind === "page") walk(n.children ?? []);
  } };
  walk(nav.nodes);
  const items = lists.flatMap((l, i) => (loaded[i] ?? []).flatMap((e) => {
    const label = labelOf(l.item, e) ?? "", value = l.item.value?.(e) ?? e.id;
    const to = l.item.path && nav.href(l.item.path, { ...params, [l.item.param]: value });
    return to && has(label) ? [{ key: l.id + "/" + value, icon: l.item.icon, label, to }] : [];
  }));
  return <ul className="wc-nav-drawer-list">
    {pages.map((p) => <DrawerRow key={p.to} icon={p.icon} label={p.label} to={p.to} />)}
    {items.map((x) => <DrawerRow key={x.key} icon={x.icon} label={x.label} mono to={x.to} />)}
    {!pages.length && !items.length && <Empty icon="search">No match for “{q}”.</Empty>}
  </ul>;
}

export function MobileDrawer({ head, foot, body, onCreate, searchPlaceholder = "Search" }: {
  head?: ReactNode; foot?: ReactNode; body?: ReactNode; searchPlaceholder?: string;
  onCreate?: (r: CreateRequest) => void;
}) {
  const { nav, params, useActive, Icon } = useNav();
  const [levels, setLevels] = useState<Level[]>([]);
  const [q, setQ] = useState("");
  const crumbs = useCrumbs(useActive());
  const level = levels[levels.length - 1];
  const push = (l: Level) => setLevels([...levels, l]);
  return (
    <div className="wc-nav-drawer">
      {head && <header className="wc-nav-drawer-head">{head}</header>}
      {body ? <div className="wc-nav-drawer-body">{body}</div> : <div className="wc-nav-drawer-body">
        <form role="search" className="wc-nav-drawer-search" onSubmit={(e) => e.preventDefault()}>
          <Icon name="search" />
          <input type="search" aria-label="Search navigation" placeholder={searchPlaceholder} value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        {q.trim() ? <Search q={q.trim()} /> : <>
          {!level && crumbs.length > 1 && <section className="wc-nav-drawer-here" aria-label="Current location">
            <small>You are in</small>
            <div className="wc-nav-drawer-trail">{crumbs.map((c, i) => <span key={i} data-kind={c.mono ? "item" : undefined}>{i > 0 && <Icon name="chevron-right" size={14} />}{c.to ? <Link to={c.to}>{c.label}</Link> : <span>{c.label}</span>}</span>)}</div>
          </section>}
          {level && <button type="button" className="wc-nav-drawer-back" onClick={() => setLevels(levels.slice(0, -1))}>
            <Icon name="chevron-left" size={20} /><span>{levels.length > 1 ? levels[levels.length - 2].title : "Menu"}</span><strong>{level.title}</strong></button>}
          {level ? <ul className="wc-nav-drawer-list" key={levels.length}>
            {level.list && <ListItems level={level} push={push} onCreate={onCreate} />}
            {level.nodes.map((n) => <NodeRow key={n.id} node={n} params={level.params} entity={level.entity} push={push} />)}
          </ul> : nav.nodes.map((g) => g.kind === "group" && <section key={g.id} className="wc-nav-drawer-group">
            <h3>{g.label}</h3>
            <ul className="wc-nav-drawer-list">{g.children.map((n) => <NodeRow key={n.id} node={n} params={params} push={push} />)}</ul>
          </section>)}
        </>}
      </div>}
      {foot && <footer className="wc-nav-drawer-foot">{foot}</footer>}
    </div>
  );
}
