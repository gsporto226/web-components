// Trail: the breadcrumbs, the phone navigation bar (IosBar) and the section chips, from the map, the URL and
// the Active entities.
//
// Design choices:
// - Groups are not crumbs. An entity crumb is mono and named once its entity loads (empty meanwhile, so the trail
//   keeps its shape); an item without a source is named by its param.
// - A page with chips opens on its first section, so that section ends the trail ("app-x / Runs").
// - A crumb whose URL lands on the current screen is text, not a link.
// - The components take `active` as a prop (not useActive) so a page can hand in its own snapshot.
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Breadcrumb, type Crumb } from "./Breadcrumb.js";
import { useNav, type Active } from "./context.js";
import { isItem, keyOf, labelOf, type ListNode, type PageNode } from "./core.js";

// useActiveOf: the URL's node chain with its params resolved, the loaded entities, and each step's key.
export function useActiveOf(active: Active) {
  const { nav, params: scope } = useNav();
  const m = nav.match(useLocation().pathname);
  const params = { ...scope, ...m?.params, ...active.params };
  let k = "";
  const steps = (m?.steps ?? []).map((node) => ({ node, key: (k = keyOf(k, node, params)) }));
  return { steps, params, entities: active.entities };
}

export function useCrumbs(active: Active): Crumb[] {
  const { nav } = useNav();
  const { steps, params, entities } = useActiveOf(active);
  const here = nav.landing(useLocation().pathname);
  const crumbs = steps.filter((s) => s.node.kind !== "group").map(({ node }) => {
    const n = node as PageNode | ListNode;
    const item = isItem(n);
    const label = item ? (n.source ? labelOf(n, entities[n.param]) : params[n.param]) : labelOf(n);
    const to = n.path ? nav.href(n.path, params) : undefined;
    return { label, mono: item, to: to && nav.landing(to) !== here ? to : undefined };
  });
  const first = nav.firstSection(steps[steps.length - 1]?.node);
  return first ? [...crumbs, { label: labelOf(first), mono: false, to: undefined }] : crumbs;
}

// Trail: the desktop breadcrumbs.
export const Trail = ({ active }: { active: Active }) => <Breadcrumb items={useCrumbs(active)} />;

// useBackCrumbs: the crumbs for IosBar. A page with chips is not a parent of its sections (they are siblings, its own
// URL is one of them), and a toggle-only row has no page: neither is a back target.
export function useBackCrumbs(active: Active) {
  const crumbs = useCrumbs(active), { steps } = useActiveOf(active);
  const nodes = steps.filter((s) => s.node.kind !== "group").map((s) => s.node as PageNode);
  const host = nodes.map((n) => !!n.chips).lastIndexOf(true);
  return crumbs.map((c, i) => i === host || nodes[i]?.toggleOnly ? { ...c, to: undefined } : c);
}

// IosBar: the phone's breadcrumbs, after iOS navigation bars: "‹ parent" and the title. Without a parent
// data-noback puts the title at the start. #wc-nav-bar-end is a slot a page may portal a control into.
// A long press (or right click) on the back button lists the whole trail; a swipe from the left edge goes back.
export function IosBar({ crumbs }: { crumbs: Crumb[] }) {
  const { Icon } = useNav();
  const leaf = crumbs[crumbs.length - 1];
  const parent = crumbs.slice(0, -1).reverse().find((c) => c.to);
  const [trail, setTrail] = useState(false);
  const press = useRef<number | undefined>(undefined), pressed = useRef(false);
  const navigate = useNavigate();
  useEffect(() => {
    if (!parent?.to) return;
    let x0 = -1, y0 = 0;
    const start = (e: TouchEvent) => { const t = e.touches[0]; x0 = t.clientX < 24 ? t.clientX : -1; y0 = t.clientY; };
    const end = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (x0 >= 0 && t.clientX - x0 > 80 && Math.abs(t.clientY - y0) < 60) { document.documentElement.dataset.vt = "back"; navigate(parent.to!, { viewTransition: true }); }
      x0 = -1;
    };
    addEventListener("touchstart", start, { passive: true }); addEventListener("touchend", end);
    return () => { removeEventListener("touchstart", start); removeEventListener("touchend", end); };
  }, [parent?.to, navigate]);
  return <div className="wc-nav-bar" data-noback={parent ? undefined : ""}>
      {parent && <Link to={parent.to!} data-vt="back" className="wc-nav-bar-back" aria-label={`Back to ${parent.label ?? ""}`}
        onPointerDown={() => { pressed.current = false; press.current = window.setTimeout(() => { pressed.current = true; setTrail(true); }, 450); }}
        onPointerUp={() => clearTimeout(press.current)} onPointerLeave={() => clearTimeout(press.current)}
        onContextMenu={(e) => { e.preventDefault(); setTrail(true); }}
        onClick={(e) => { if (pressed.current) e.preventDefault(); }}>
        <Icon name="chevron-left" size={16} /><span data-kind={parent.mono ? "item" : undefined}>{parent.label}</span></Link>}
      <h1 className="wc-nav-bar-title" data-kind={leaf?.mono ? "item" : undefined} aria-current="page">{leaf?.label}</h1>
      <div id="wc-nav-bar-end" className="wc-nav-bar-end" />
      {trail && <>
        <div className="wc-nav-bar-scrim" onClick={() => setTrail(false)} />
        <nav className="wc-nav-bar-trail" aria-label="Breadcrumb"><ol>
          {crumbs.slice(0, -1).reverse().map((c, i) => <li key={i}>{c.to
            ? <Link to={c.to} data-kind={c.mono ? "item" : undefined} onClick={() => setTrail(false)}>{c.label}</Link>
            : <span>{c.label}</span>}</li>)}
        </ol></nav>
      </>}
    </div>;
}

// useSections: the nearest page with `chips` and its child pages (lists and hidden pages left out), the current one
// (the first while the page itself is open); null outside such a page.
export function useSections(active: Active) {
  const { nav } = useNav();
  const { steps, params } = useActiveOf(active);
  const at = steps.map((s) => s.node.kind === "page" && !!s.node.chips).lastIndexOf(true);
  if (at < 0) return null;
  const parent = steps[at].node as PageNode;
  const pages = (parent.children ?? []).filter((c): c is PageNode => c.kind === "page" && !c.hidden);
  const cur = steps[at + 1]?.node ?? pages[0];
  return { label: parent.chips!, current: pages.findIndex((x) => x === cur),
    pages: pages.map((x) => ({ id: x.id, icon: x.icon, label: labelOf(x) ?? "", to: nav.href(x.path!, params) ?? "" })) };
}

// SectionChips: the desktop chip row of a page's sibling sections. The current chip is text (aria-current).
export function SectionChips({ active }: { active: Active }) {
  const { Icon } = useNav(), s = useSections(active);
  if (!s) return null;
  return <nav aria-label={s.label} className="wc-nav-chips">
    {s.pages.map((x, i) => i === s.current
      ? <span key={x.id} aria-current="page" ref={(a) => a?.scrollIntoView?.({ block: "nearest", inline: "nearest" })}><Icon name={x.icon} size={16} />{x.label}</span>
      : <Link key={x.id} to={x.to}><Icon name={x.icon} size={16} />{x.label}</Link>)}
  </nav>;
}

// SectionTabs: the phone's take on the chips (a .tabs strip); data-vt says which way a page transition slides.
export function SectionTabs({ active }: { active: Active }) {
  const { Icon } = useNav(), s = useSections(active);
  if (!s) return null;
  return <nav aria-label={s.label} className="wc-nav-tabs"><div className="wc-nav-tabs-strip">
    {s.pages.map((x, i) => i === s.current
      ? <span key={x.id} aria-current="page" ref={(a) => a?.scrollIntoView?.({ block: "nearest", inline: "center" })}><Icon name={x.icon} size={16} />{x.label}</span>
      : <Link key={x.id} to={x.to} replace data-replace="" data-vt={i < s.current ? "back" : "fwd"}><Icon name={x.icon} size={16} />{x.label}</Link>)}
  </div></nav>;
}
