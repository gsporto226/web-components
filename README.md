# @gsporto226/web-components

Navegação para React guiada por um mapa: sidebar em árvore, drawer mobile em drill-down, breadcrumb, barra de
navegação de celular (IosBar) e chips de seção. Tudo sai de **um único mapa tipado**. Extraído do Terrafy.

```
              defineNav({ nodes, base })
                         │
   ┌─────────┬───────────┼────────────┬──────────────┐
   ▼         ▼           ▼            ▼              ▼
 NavTree  MobileDrawer  Trail       IosBar        SectionChips /
 (desktop) (celular)   (breadcrumb) (celular)     SectionTabs
```

Adicionar uma página = adicionar um nó. A sidebar, o drawer, o breadcrumb, os chips e a busca passam a mostrá-la.

## Instalação

```sh
npm install github:gsporto226/web-components
```

Peer dependencies: `react` ≥ 18, `react-router` ≥ 7, `react-aria-components` ≥ 1.5.

```ts
import "@gsporto226/web-components/tokens.css"; // valores iniciais dos tokens --tf-* (tema deck-dark do Terrafy)
import "@gsporto226/web-components/nav.css";    // o visual (classes .tree, .md-*, .crumbs, .ios-*)
```

Para trocar o tema, sobrescreva os tokens `--tf-*` no seu `:root`. Coloque o `NavTree` dentro de um container
`.nav` e o drawer dentro de `.sidebar.mdrawer`: o CSS usa esses containers.

## Exemplo mínimo

```tsx
import { defineNav, NavProvider, NavTree, MobileDrawer, Trail, type Node } from "@gsporto226/web-components";

type Icon = "folder" | "runs" | "sliders" | "chevron-right" | "chevron-down" | "chevron-left" | "search" | "plus" | "inbox";
type Data = { list: { url: (p: Record<string, string | undefined>) => string } };

const nodes: Node<Icon, Data>[] = [
  { kind: "group", id: "main", label: "Main", children: [
    { kind: "page", id: "runs", path: "runs", label: "Runs", icon: "runs", perm: "runs:read" },
    { kind: "list", id: "projects", label: "Projects", icon: "folder", perm: "projects:read", count: true, toggleOnly: true,
      source: { url: (p) => `/api/${p.org}/projects` },
      create: { perm: "projects:write", label: "New project", what: "project" },
      item: { kind: "page", id: "project", path: "projects/:project", param: "project", icon: "folder",
        label: (e) => String(e.name), chips: "Project sections",
        children: [
          { kind: "page", id: "p-runs", path: "projects/:project/runs", label: "Runs", icon: "runs" },
          { kind: "page", id: "p-settings", path: "projects/:project/settings", label: "Settings", icon: "sliders",
            anchors: [{ id: "general", label: "General", icon: "sliders" },
                      { id: "danger", label: "Danger zone", icon: "sliders", show: (c) => c.can("projects:write") }] },
        ] } },
  ] },
];
export const nav = defineNav({ nodes, base: "/orgs/:org" });

function Sidebar({ org, can }: { org: string; can: (p: string, whileLoading?: boolean) => boolean }) {
  return <NavProvider value={{
    nav, can, Icon: MyIcon, params: { org }, storageKey: `nav:${org}`,
    useRows: (src, p, enabled) => useFetchList(enabled && src ? src.url(p) : null), // seu data layer
    useActive: () => ({ params: {}, entities: {} }),                             // entidades que a URL nomeia
  }}>
    <nav className="nav"><NavTree /></nav>
  </NavProvider>;
}
```

## Os nós

| Tipo | O que é |
|---|---|
| `group` | Cabeçalho de seção da sidebar. Não vira breadcrumb. |
| `page` | Uma URL (`path`, padrão do react-router sob `base`; começando com `/` ignora a base). Tem `children` (sub-páginas) e `anchors` (seções internas). |
| `list` | Linha cujos filhos são entidades carregadas (`source`). Cada entidade é renderizada pelo nó `item`, cujo `param` recebe o valor. |
| anchor | Seção dentro de uma página: `id`, `label`, `icon` e a regra `show`. |

Flags de `page`: `perm` (aparece enquanto as permissões carregam; `strict` só depois do sim), `end`,
`toggleOnly` (a linha só expande), `hidden` (no breadcrumb, fora da sidebar), `index` (a aba que a URL do pai abre),
`chips` (os filhos viram chips de seção), `badge`, `status` (o ponto de um item que pede atenção: `{ dot, label }`),
`ownHeader`.

Flags de `list`: `count` (mostra o total e carrega logo), `lazy` (só carrega aberta), `create` (botão "+").

## O adaptador (`NavProvider`)

Os componentes não buscam dados. O app fornece:

| Campo | Para quê |
|---|---|
| `nav` | O retorno de `defineNav`. |
| `params` | Os params do escopo (os da `base`, por exemplo `{ org }`). |
| `can(perm, whileLoading?)` | A checagem de permissão. |
| `Icon` | O componente de ícone do app. Ele também precisa desenhar `chevron-right`, `chevron-down`, `chevron-left`, `search`, `plus` e `inbox`. |
| `useRows(source, params, enabled)` | Hook: as entidades de uma lista (`undefined` enquanto carrega). |
| `useBadge?(source, params)` | Hook: a contagem de um badge. |
| `useActive()` | Hook: o que a URL nomeia além dos próprios params (por exemplo, uma stack nomeia o projeto) e as entidades carregadas. |
| `renderCreate?` | O fluxo de criação atrás do "+" de uma lista. |
| `storageKey?` | Onde a sidebar guarda os ramos abertos (localStorage). |

## Componentes

- **`NavTree`**: sidebar no modelo do explorer do VS Code. Linha-guia por nível, chevron como sufixo, sticky scroll,
  busca fuzzy com destaque (mostra o caminho de ancestrais), ARIA tree com teclado (↑ ↓ Home End ← → Enter) e
  roving tabindex.
- **`MobileDrawer`**: um nível por vez, linhas de 48px, "Back", card "onde você está", busca por páginas e itens.
  O app passa `head`, `foot` e `body` (este substitui a navegação enquanto estiver definido, por exemplo uma lista
  de orgs) e cuida de abrir e fechar.
- **`Trail`** / **`useCrumbs`** / **`Breadcrumb`**: breadcrumb. Com mais de 3 itens, os do meio vão para um menu "...".
- **`IosBar`** + **`useBackCrumbs`**: barra de celular com "‹ pai" e título. Long press lista a trilha; swipe na
  borda volta.
- **`SectionChips`** (desktop) / **`SectionTabs`** (celular): as abas irmãs de uma página com `chips`.
- **`visible(anchors, ctx)`**: o mesmo filtro que a sidebar usa, para a página renderizar só as seções visíveis.

## Decisões de design

1. Um mapa, várias superfícies. Nenhuma superfície tem lista própria de links.
2. A permissão fica declarada no nó e é avaliada por uma função só, então nenhum item leva a uma seção vazia.
3. Abas, seções e sub-páginas são nós do mesmo mapa, não componentes de cada tela.
4. O ponto de status só aparece em estados que pedem atenção; um item saudável não tem ponto.
5. Escreva um teste para garantir que todo `nav.paths()` tem rota no seu router.

## Desenvolvimento

```sh
npm install
npm test
npm run build
```
