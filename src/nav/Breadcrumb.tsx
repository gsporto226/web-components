// Breadcrumb: the path at the top of every detail screen.
//
// Design choices:
// - Section names use body text; slugs and IDs are mono, as in the design.
// - The last crumb is the current page: plain text with aria-current, never a link. A crumb without `to` is
//   plain text too; Trail drops `to` from any crumb whose URL lands on the current screen (nav.landing).
// - A label still loading renders as an empty crumb, so the trail keeps its shape and does not jump.
// - Screens usually render it through Trail, which derives the crumbs from the map.
// - More than 3 crumbs (any width): the first, a "..." button, the last 2. The button is a React Aria
//   MenuTrigger whose Menu lists the hidden crumbs as links (keyboard: Enter/Space opens, arrows move,
//   Escape closes); a crumb without a URL is listed disabled.

import { Link, useHref, useNavigate } from "react-router";
import { Button, Menu, MenuItem, MenuTrigger, Popover, RouterProvider } from "react-aria-components";

// A crumb: section names in body text, entity slugs and IDs mono; the last one is the current page.
export type Crumb = { label?: string; to?: string; mono?: boolean };

export function Breadcrumb({ items }: { items: Crumb[] }) {
  const navigate = useNavigate();
  const hidden = items.length > 3 ? items.slice(1, -2) : [];
  const shown: (Crumb | "more")[] = hidden.length ? [items[0], "more", ...items.slice(-2)] : items;
  return (
    <nav aria-label="Breadcrumb" className="wc-nav-crumbs">
      <ol>
        {shown.map((c, i) => {
          if (c === "more") return <li key={i}>
            <RouterProvider navigate={(to) => navigate(to)} useHref={useHref}>
              <MenuTrigger>
                <Button className="wc-nav-crumbs-more" aria-label={`${hidden.length} more`}>...</Button>
                <Popover placement="bottom start" className="wc-nav-crumbs-menu">
                  <Menu aria-label="Hidden breadcrumbs">
                    {hidden.map((h, j) => <MenuItem key={j} id={j} href={h.to} isDisabled={!h.to} textValue={h.label ?? ""} data-kind={h.mono ? "item" : undefined}>{h.label}</MenuItem>)}
                  </Menu>
                </Popover>
              </MenuTrigger>
            </RouterProvider>
          </li>;
          const leaf = i === shown.length - 1;
          const kind = c.mono ? "item" : undefined;
          return <li key={i}>{leaf || !c.to
            ? <span data-kind={kind} aria-current={leaf ? "page" : undefined}>{c.label}</span>
            : <Link data-kind={kind} to={c.to}>{c.label}</Link>}</li>;
        })}
      </ol>
    </nav>
  );
}
