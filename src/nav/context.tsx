// NavProvider: the adapter between the navigation components and the app (data, permissions, icons).
//
// Design choices:
// - The components never fetch. The app supplies hooks that turn the map's opaque sources into rows, counts and
//   the entities the URL names, so any data layer (fetch, react-query, a store) plugs in.
// - Icons come from the app's own Icon component; it must also draw the BuiltinIcon names the components use.
// - `params` are the scope's params (the base pattern's, e.g. { org }); every row starts from them.
import { createContext, useContext, type ComponentType, type ReactNode } from "react";
import type { Can, Entity, ListNode, Nav, NavData, Params } from "./core.js";

export type BuiltinIcon = "chevron-right" | "chevron-down" | "chevron-left" | "search" | "plus" | "inbox";
// Active: what the URL names beyond its own params (a stack names its project) and the loaded entities by param.
export type Active = { params: Params; entities: Record<string, Entity | undefined> };
export type CreateRequest<I extends string = string, D extends NavData = NavData> = { list: ListNode<I, D>; params: Params; entity?: Entity };

export type NavAdapter<I extends string = string, D extends NavData = NavData> = {
  nav: Nav<I, D>;
  params: Params;
  can: Can;
  Icon: ComponentType<{ name: I | BuiltinIcon; size?: number }>;
  // useRows: a list's entities (undefined while loading); enabled false: load nothing.
  useRows: (source: D["list"], params: Params, enabled: boolean) => Entity[] | undefined;
  // useBadge: a badge's count (0 or undefined: no badge; a string may end in "+").
  useBadge?: (source: D["badge"], params: Params) => number | string | undefined;
  // useActive: the entities the current URL names.
  useActive: () => Active;
  // renderCreate: the sidebar's create flow behind a list's "+"; created(id) closes it and opens the new item.
  renderCreate?: (r: CreateRequest<I, D> & { close: () => void; created: (id: string) => void }) => ReactNode;
  // storageKey: where the sidebar keeps its open state (localStorage); absent: not kept.
  storageKey?: string;
};

const Ctx = createContext<NavAdapter<any, any> | null>(null);
export function NavProvider<I extends string, D extends NavData>({ value, children }: { value: NavAdapter<I, D>; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useNav<I extends string = string, D extends NavData = NavData>(): NavAdapter<I, D> {
  const v = useContext(Ctx);
  if (!v) throw new Error("useNav: wrap the navigation in <NavProvider>");
  return v;
}
