// Playground: the nav family over a made-up app, styled only by theme.css (the example of the styling contract).
// Run: npm run play. Resize under 768px for the phone surfaces (drawer, IosBar, tabs).
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router";
import {
  AnchorLayout, defineNav, IosBar, MobileDrawer, NavProvider, NavTree, SectionChips, SectionTabs, Trail,
  useBackCrumbs, useLinkTransitions, useSearchShortcut, type Active, type Node,
} from "../src/index.js";
import "../src/nav/layout.css";
import "./theme.css";

type Icon = "home" | "folder" | "runs" | "sliders" | "shield" | "chevron-right" | "chevron-down" | "chevron-left" | "search" | "plus" | "inbox";
const glyph: Record<Icon, string> = { home: "⌂", folder: "▤", runs: "▶", sliders: "≡", shield: "◆", "chevron-right": "›",
  "chevron-down": "⌄", "chevron-left": "‹", search: "⌕", plus: "+", inbox: "▢" };
const MyIcon = ({ name }: { name: Icon; size?: number }) => <span className="icon" aria-hidden="true">{glyph[name]}</span>;

type Data = { list: "projects" };
const projects = [{ id: "atlas", name: "atlas", failed: true }, { id: "borealis", name: "borealis" }, { id: "cirrus", name: "cirrus" }];
const anchors = [
  { id: "general", label: "General", icon: "sliders" },
  { id: "access", label: "Access", icon: "shield" },
  { id: "danger", label: "Danger zone", icon: "shield", show: (c: { can: (p: string) => boolean }) => c.can("admin") },
] as const;

const nodes: Node<Icon, Data>[] = [
  { kind: "group", id: "main", label: "Main", children: [
    { kind: "page", id: "home", path: "home", label: "Home", icon: "home" },
    { kind: "page", id: "runs", path: "runs", label: "Runs", icon: "runs", badge: undefined },
    { kind: "list", id: "projects", label: "Projects", icon: "folder", count: true, toggleOnly: true, source: "projects",
      item: { kind: "page", id: "project", path: "projects/:project", param: "project", icon: "folder", chips: "Project sections",
        label: (e) => String(e.name), status: (e) => e.failed ? { dot: "failed", label: "Last run failed" } : undefined,
        children: [
          { kind: "page", id: "p-runs", path: "projects/:project/runs", label: "Runs", icon: "runs", index: true },
          { kind: "page", id: "p-settings", path: "projects/:project/settings", label: "Settings", icon: "sliders", anchors },
        ] } },
  ] },
  { kind: "group", id: "org", label: "Organization", children: [
    { kind: "page", id: "settings", path: "settings", label: "Settings", icon: "sliders", anchors },
  ] },
];
const nav = defineNav({ nodes, base: "/orgs/:org" });
const can = () => true;
const useActive = (): Active => {
  const { project } = useParams();
  const p = projects.find((x) => x.id === project);
  return { params: {}, entities: p ? { project: p } : {} };
};

function Page({ title, settings }: { title: string; settings?: boolean }) {
  const active = useActive();
  return <main className="page">
    <Trail active={active} />
    <SectionChips active={active} />
    <h1>{title}</h1>
    {settings ? <AnchorLayout anchors={anchors} ctx={{ can }} Icon={MyIcon}
      content={{ general: <p>Name, description and defaults.</p>, access: <p>Who can read and change this.</p>, danger: <p>Delete everything.</p> }} />
      : <p>Content of {title}. Try "/" or Ctrl+K to search the navigation.</p>}
  </main>;
}

function Shell() {
  const [drawer, setDrawer] = useState(false);
  const active = useActive();
  useSearchShortcut(() => { if (matchMedia("(max-width: 767px)").matches) setDrawer(true); }); // desktop: the sidebar is open
  useLinkTransitions();
  return <div className="shell">
    <aside className="sidebar"><NavTree /></aside>
    <header className="phone-bar"><button type="button" onClick={() => setDrawer(true)}>☰</button><IosBar crumbs={useBackCrumbs(active)} /></header>
    {drawer && <div className="drawer-backdrop" onClick={() => setDrawer(false)}>
      <div className="drawer" onClick={(e) => { if ((e.target as Element).closest("a")) setDrawer(false); e.stopPropagation(); }}>
        <MobileDrawer head={<strong>Acme</strong>} foot={<small>you@example.com</small>} />
      </div></div>}
    <Routes>
      <Route path="home" element={<Page title="Home" />} />
      <Route path="runs" element={<Page title="Runs" />} />
      <Route path="settings" element={<Page title="Settings" settings />} />
      <Route path="projects/:project/runs" element={<Page title="Project runs" />} />
      <Route path="projects/:project/settings" element={<Page title="Project settings" settings />} />
      <Route path="*" element={<Navigate to="home" replace />} />
    </Routes>
    <footer className="phone-tabs"><SectionTabs active={active} /></footer>
  </div>;
}

function App() {
  return <NavProvider value={{ nav, can, Icon: MyIcon, params: { org: "acme" }, storageKey: "playground",
    useRows: (src, _p, on) => (on && src === "projects" ? projects : undefined), useActive }}>
    <Routes><Route path="/orgs/:org/*" element={<Shell />} /><Route path="*" element={<Navigate to="/orgs/acme/home" replace />} /></Routes>
  </NavProvider>;
}

createRoot(document.getElementById("root")!).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
