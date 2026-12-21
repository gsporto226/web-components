// AnchorLayout: a page as its in-page sections (anchors) stacked at the page's width. Extracted from Terrafy.
//
// Design choices:
// - The anchors are a page node's `anchors` from the map, filtered by their `show` rule for `ctx` (the sidebar uses
//   the same rule). `content` has exactly one entry per anchor id (typed); a falsy entry hides its section.
// - The URL hash names the anchor: on mount and on every hash change (a chip, a sidebar leaf) the page smooth-scrolls
//   to it and the spy holds that section active until the scroll settles (no flash of the sections passed).
//   The section in view (the last whose top passed a reading line under the chips; near the page's end the line
//   slides to the bottom so a short last section still wins) writes its id back to the hash (replace). Only the
//   scroller that holds the sections counts: dragging the chip row sideways never changes the active chip.
// - The chip row (.wc-nav-chips) tops the layout. With `slot` (an element id) it is portaled there instead, for
//   example a phone footer. Its measured height is --wc-nav-chips-h on .wc-nav-anchors (0 when portaled), so the
//   app can stop sections under it (scroll-margin-top).
// - Each section: .wc-nav-anchor (id "anchor-<id>") > .wc-nav-anchor-head (heading + `actions[id]`), then the content,
//   wrapped in .wc-nav-anchor-panel unless variant is "plain".

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router";
import type { ComponentType } from "react";
import { visible, type Anchor, type Ctx } from "./core.js";

// scrollerOf: the element that scrolls the page (the nearest overflow ancestor, else the document).
const scrollerOf = (el: HTMLElement | null): Element => {
  let sc = el?.parentElement;
  while (sc && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
  return sc ?? document.scrollingElement ?? document.documentElement;
};
const SETTLE_MS = 150; // a click's smooth scroll counts as over after this long without a scroll event

export function AnchorLayout<I extends string, A extends readonly Anchor<I>[]>({ anchors, ctx, content, actions = {}, variant = "panel", slot: slotId, Icon, label = "Page sections" }:
  { anchors: A; ctx: Ctx; content: Record<A[number]["id"], ReactNode>; actions?: Partial<Record<A[number]["id"], ReactNode>>; variant?: "panel" | "plain";
    slot?: string; Icon: ComponentType<{ name: I; size?: number }>; label?: string }) {
  const acts = actions as Partial<Record<string, ReactNode>>;
  const [slot, setSlot] = useState<Element | null>(null);
  useEffect(() => setSlot(slotId ? document.getElementById(slotId) : null), [slotId]);
  const inPage = () => (slot ? 0 : navRef.current?.offsetHeight ?? 0); // footer chips take no room at the top
  const body = content as Record<string, ReactNode>;
  const shown = visible(anchors, ctx).filter((s) => body[s.id]);
  const { hash, key } = useLocation();
  const navigate = useNavigate();
  const written = useRef("");
  const navRef = useRef<HTMLElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const active = hash.slice(1) || shown[0]?.id;
  // A click (or any hash we did not write) scrolls to its section and locks the spy on it until the smooth scroll
  // settles, so the sections passed on the way never flash active.
  const lock = useRef(0);
  const settle = () => { clearTimeout(lock.current); lock.current = window.setTimeout(() => { lock.current = 0; }, SETTLE_MS); };
  useEffect(() => {
    if (!hash || hash === written.current) return;
    written.current = hash;
    settle();
    document.getElementById("anchor-" + hash.slice(1))?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [hash, key]);
  useEffect(() => () => clearTimeout(lock.current), []);
  const ids = shown.map((s) => s.id).join(",");
  // Scroll spy by position, not IntersectionObserver: IO only reports threshold crossings, and a short last section
  // that never reaches the top would never win. The active section is the last one whose top is above a reading line
  // just under the sticky chips; in the last screenful of scroll that line slides down to the viewport's bottom, so
  // every section below it, the last included, takes its turn before the end of the page.
  useEffect(() => {
    let raf = 0;
    const spy = (e: Event) => {
      const sc = scrollerOf(root.current);
      // Only the page's vertical scroll counts: a scroller that does not hold the sections (the chip row dragged
      // sideways, a table scrolled across) must not move the active chip.
      if (e.target instanceof Element && e.target !== sc) return;
      if (lock.current) { settle(); return; }
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
        const doc = sc === document.scrollingElement || sc === document.documentElement;
        const vt = doc ? 0 : sc.getBoundingClientRect().top, h = sc.clientHeight, max = sc.scrollHeight - h;
        if (max <= 0) return; // nothing scrolls: the hash (or the first section) stays
        const line0 = vt + inPage() + 32, range = Math.min(h, max);
        const frac = range > 0 ? Math.min(1, Math.max(0, (sc.scrollTop - (max - range)) / range)) : 0;
        const line = line0 + frac * (vt + h - 1 - line0);
        let best = "";
        for (const id of ids.split(",")) {
          const r = document.getElementById("anchor-" + id)?.getBoundingClientRect();
          if (r && (r.height || r.width) && (r.top <= line || !best)) best = id; // a hidden section has no box
        }
        if (best && "#" + best !== written.current) { written.current = "#" + best; navigate({ hash: best }, { replace: true, preventScrollReset: true }); }
      });
    };
    addEventListener("scroll", spy, { capture: true, passive: true });
    return () => { cancelAnimationFrame(raf); removeEventListener("scroll", spy, { capture: true }); };
  }, [ids, navigate, slot]); 
  // The chip row's measured height feeds --wc-nav-chips-h, the same height the scroll spy skips.
  useEffect(() => {
    const nav = navRef.current, set = () => root.current?.style.setProperty("--wc-nav-chips-h", `${inPage()}px`);
    set();
    if (!nav || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(set);
    ro.observe(nav);
    return () => ro.disconnect();
  }, [slot]);  // Keep the active chip in view in its row: scroll the row only (scrollIntoView would also stop the page's smooth scroll).
  useEffect(() => {
    const nav = navRef.current, a = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && a) nav.scrollTo?.({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);
  const chips = <nav ref={navRef} aria-label={label} className="wc-nav-chips">
        {shown.map((s) => <Link key={s.id} to={{ hash: s.id }} replace preventScrollReset aria-current={s.id === active ? "true" : undefined}
          onClick={() => { written.current = ""; }}>
          <Icon name={s.icon} size={16} />{s.label}</Link>)}
      </nav>;
  return (
    <div className="wc-nav-anchors" ref={root}>
      {slot ? createPortal(chips, slot) : chips}
      {shown.map((s) => <section key={s.id} id={"anchor-" + s.id} aria-label={s.label} className="wc-nav-anchor">
        <div className="wc-nav-anchor-head"><h2 className="wc-nav-anchor-heading"><Icon name={s.icon} size={18} />{s.label}</h2>{acts[s.id]}</div>
        {variant === "panel" ? <div className="wc-nav-anchor-panel">{body[s.id]}</div> : body[s.id]}
      </section>)}
    </div>
  );
}
