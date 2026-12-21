import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
afterEach(cleanup);
import { MemoryRouter } from "react-router";
import { AnchorLayout } from "./AnchorLayout.js";
const Icon = ({ name }: { name: string }) => <i data-icon={name} />;

const anchors = [{ id: "a", label: "A", icon: "sliders" }, { id: "b", label: "B", icon: "server" }] as const;
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

describe("AnchorLayout scroll spy", () => {
  it("does not change the active chip when the chip row scrolls sideways", async () => {
    Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 800 });
    Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, value: 2000 });
    render(<MemoryRouter initialEntries={["/#a"]}><AnchorLayout Icon={Icon} anchors={anchors} ctx={{} as never} content={{ a: "x", b: "y" }} /></MemoryRouter>);
    // Section b's top is past the reading line, a above it: a page scroll would pick b.
    const box = (top: number) => () => ({ top, bottom: top + 100, left: 0, right: 0, width: 0, height: 100, x: 0, y: top, toJSON() {} }) as DOMRect;
    document.getElementById("anchor-a")!.getBoundingClientRect = box(-500);
    document.getElementById("anchor-b")!.getBoundingClientRect = box(0);
    const nav = screen.getByRole("navigation", { name: "Page sections" });
    await act(async () => { fireEvent.scroll(nav); await frame(); await frame(); });
    expect(screen.getByRole("link", { name: "A" }).getAttribute("aria-current")).toBe("true");
    // The page's own scroll still moves it.
    await act(async () => { fireEvent.scroll(document); await frame(); await frame(); });
    expect(screen.getByRole("link", { name: "B" }).getAttribute("aria-current")).toBe("true");
  });

  // jsdom has no layout: the page is laid out by hand (sections 600, 600, 600 and a short 100 px last one, in a
  // 800 px document viewport) and every getBoundingClientRect follows scrollTop.
  it("activates every section in turn while scrolling to the end, and a click without flashing others", async () => {
    const ids = ["a", "b", "c", "d"] as const, heights = [600, 600, 600, 100];
    const four = ids.map((id) => ({ id, label: id.toUpperCase(), icon: "sliders" })) as unknown as readonly { id: "a" | "b" | "c" | "d"; label: string; icon: "sliders" }[];
    const de = document.documentElement, H = 800, total = heights.reduce((a, b) => a + b);
    Object.defineProperty(de, "clientHeight", { configurable: true, value: H });
    Object.defineProperty(de, "scrollHeight", { configurable: true, value: total });
    const scrollTo = async (y: number) => { de.scrollTop = y; await act(async () => { fireEvent.scroll(document); await frame(); await frame(); }); };
    await scrollTo(0);
    render(<MemoryRouter><AnchorLayout Icon={Icon} anchors={four as never} ctx={{} as never} content={{ a: "1", b: "2", c: "3", d: "4" }} /></MemoryRouter>);
    const offsets = heights.map((_, i) => heights.slice(0, i).reduce((a, b) => a + b, 0));
    ids.forEach((id, i) => {
      const el = document.getElementById("anchor-" + id)!;
      el.getBoundingClientRect = () => ({ top: offsets[i] - de.scrollTop, bottom: offsets[i] + heights[i] - de.scrollTop, left: 0, right: 0, width: 1, height: heights[i], x: 0, y: 0, toJSON() {} }) as DOMRect;
      // scrollIntoView lands as far as the page goes, in steps, like a smooth scroll.
      el.scrollIntoView = () => { const to = Math.min(offsets[i], total - H); void (async () => { for (let y = de.scrollTop; y !== to; ) { y += Math.sign(to - y) * Math.min(100, Math.abs(to - y)); await scrollTo(y); } })(); };
    });
    const current = () => screen.getAllByRole("link").find((l) => l.getAttribute("aria-current"))?.textContent;
    const seen: string[] = [];
    for (let y = 0; y <= total - H; y += 50) { await scrollTo(y); if (seen.at(-1) !== current()) seen.push(current()!); }
    expect(seen).toEqual(["A", "B", "C", "D"]); // D (100 px) never reaches the top: it wins at the page's end

    // Click A from the bottom: on the way up the spy holds A, never B or C.
    const during: string[] = [];
    const watch = new MutationObserver(() => during.push(current()!));
    watch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
    await act(async () => { fireEvent.click(screen.getByRole("link", { name: "A" })); });
    await act(async () => { await new Promise((r) => setTimeout(r, 1200)); });
    watch.disconnect();
    expect(de.scrollTop).toBe(0);
    expect(new Set(during)).toEqual(new Set(["A"]));
    expect(current()).toBe("A");
  });
});
