// hooks.ts: the shell behaviors the nav components expect around them. Extracted from Terrafy.
//
// - useSearchShortcut: "/" (outside a field) and Ctrl/Cmd+K call `open` (show the sidebar or the drawer), then focus
//   the NavTree search by its id once it renders.
// - useLinkTransitions: same-origin links navigate with a View Transition. <html data-vt> is "fwd", or the link's own
//   data-vt ("back" on IosBar's back link and on earlier tabs), so the app's CSS slides the page the right way;
//   data-replace replaces the history entry. Modified clicks, targets and downloads keep the browser's behavior;
//   browsers without the API just navigate.
import { useEffect } from "react";
import { useNavigate } from "react-router";

export function useSearchShortcut(open: () => void, searchId = "tree-search") {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as Element).closest?.("input, textarea, select, [contenteditable=true]");
      if (!((e.key === "/" && !typing) || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)))) return;
      e.preventDefault();
      open();
      setTimeout(() => document.getElementById(searchId)?.focus(), 50); // after the sidebar renders
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });
}

export function useLinkTransitions() {
  const navigate = useNavigate();
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute("download")) return;
      const url = new URL(a.href);
      if (url.origin !== window.location.origin || (url.pathname === window.location.pathname && url.search === window.location.search)) return;
      e.preventDefault();
      document.documentElement.dataset.vt = a.dataset.vt ?? "fwd";
      navigate(url.pathname + url.search + url.hash, { viewTransition: true, replace: a.hasAttribute("data-replace") });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [navigate]);
}
