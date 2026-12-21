# nav

Navegação guiada por um mapa: sidebar em árvore, drawer mobile em drill-down, breadcrumb, barra de celular (IosBar)
e chips de seção, todos lidos de **um único mapa tipado** (`defineNav`). Extraído do Terrafy.

O pacote entrega o comportamento e o layout estrutural (`layout.css`). O visual é do app, que estiliza as classes
e os atributos listados em [Contrato de estilo](#contrato-de-estilo).

```ts
import "@gsporto226/web-components/nav/layout.css";
```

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
    <NavTree />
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
- **`AnchorLayout`**: a página como as suas âncoras empilhadas, com a linha de chips no topo e scroll spy (a âncora
  visível vai para o hash, e a sidebar marca). Props: `anchors`, `ctx`, `content` (uma entrada por âncora, tipada),
  `actions?`, `variant` ("panel" | "plain"), `Icon`, `slot?` (id de um elemento para onde a linha de chips vai, por
  exemplo um rodapé no celular) e `label?`.
- **`visible(anchors, ctx)`**: o mesmo filtro que a sidebar usa, para a página renderizar só as seções visíveis.
- **`useSearchShortcut(open, searchId?)`**: "/" (fora de um campo) e Ctrl/Cmd+K chamam `open` e focam a busca da árvore.
- **`useLinkTransitions()`**: links internos navegam com View Transition e marcam `<html data-vt="fwd|back">` (o
  `data-vt` do link, ou "fwd"); `data-replace` no link substitui a entrada do histórico.

## Playground

`npm run play` abre um app de exemplo com todas as superfícies, estilizado só por
[`playground/theme.css`](../../playground/theme.css): um tema completo sobre o contrato, para copiar como ponto de partida.
Abaixo de 768px aparecem o drawer, a IosBar e as abas.

## Contrato de estilo

Tudo o que não estiver nas tabelas abaixo não faz parte do contrato. Renomear ou remover um item é breaking change (major).

### Estado

| Atributo | Onde | Significado |
|---|---|---|
| `aria-current="page"` | links, crumbs, chips, tabs | a página atual |
| `aria-current="location"` | link de âncora | a seção visível da página atual |
| `aria-expanded` | link, toggle e cabeçalho de grupo | o ramo está aberto |
| `data-open="true\|false"` | `.wc-nav-row` | o ramo está aberto (a linha fica sticky) |
| `data-depth` | `.wc-nav-link`, `.wc-nav-children` | a profundidade (0 no topo). A variável `--depth` tem o mesmo valor. |
| `data-kind="page\|list\|item\|anchor"` | `.wc-nav-link`; `item` também em crumbs, drawer e barra | o tipo de nó. `item` é uma entidade (bom lugar para fonte mono) |
| `data-match` | link, cabeçalho de grupo | casa com a busca (os caracteres que casam vêm em `<mark>`) |
| `data-in-match` | `.wc-nav-group`, `.wc-nav-branch` | está dentro de um resultado da busca |
| `data-searching` | `.wc-nav-tree` | há uma busca ativa |
| `data-status` | `.wc-nav-status` | o tom do ponto, vindo de `status().dot` do nó (por exemplo `failed`, `running`) |
| `data-accent` | `.wc-nav-drawer-row` | linha de ação ("New …", "Add …") |
| `data-noback` | `.wc-nav-bar` | sem link de volta; o título ocupa o começo |
| `hidden` | `.wc-nav-toggle`, `.wc-nav-children` | não exibido |

### Classes

| Componente | Classes |
|---|---|
| NavTree | `wc-nav-search-box`, `wc-nav-search` (React Aria SearchField), `wc-nav-tree`, `wc-nav-group`, `wc-nav-group-header`, `wc-nav-branch`, `wc-nav-row`, `wc-nav-link`, `wc-nav-children`, `wc-nav-toggle`, `wc-nav-count`, `wc-nav-badge`, `wc-nav-add`, `wc-nav-status` |
| MobileDrawer | `wc-nav-drawer`, `-head`, `-body`, `-search`, `-here`, `-trail`, `-back`, `-group`, `-list`, `-row`, `-main`, `-drill`, `-label`, `-count`, `-empty`, `-foot`; o ponto usa `wc-nav-status` |
| Breadcrumb / Trail | `wc-nav-crumbs`, `wc-nav-crumbs-more`, `wc-nav-crumbs-menu` (popover do React Aria) |
| IosBar | `wc-nav-bar`, `-back`, `-title`, `-end` (também `id="wc-nav-bar-end"`, um slot para portal), `-scrim`, `-trail` |
| SectionChips / SectionTabs | `wc-nav-chips`; `wc-nav-tabs` > `wc-nav-tabs-strip` |
| AnchorLayout | `wc-nav-anchors` > (`wc-nav-chips`) + `wc-nav-anchor` (`id="anchor-<id>"`) > `wc-nav-anchor-head` > `wc-nav-anchor-heading`; `wc-nav-anchor-panel` |

### Variáveis de layout

Defina no container ou no `:root`.

| Variável | Padrão | Mede |
|---|---|---|
| `--wc-nav-row-h` | 32px | altura da linha da árvore (e o passo do sticky) |
| `--wc-nav-indent` | 12px | recuo por nível |
| `--wc-nav-pad` | 8px | espaço antes do ícone do primeiro nível |
| `--wc-nav-gap` | 8px | ícone → rótulo → sufixo |
| `--wc-nav-status-size` | 8px | o ponto de status |
| `--wc-nav-drawer-row-h` | 48px | linha do drawer (mínimo de toque com folga) |
| `--wc-nav-chips-h` | medida | altura da linha de chips do AnchorLayout, escrita pelo componente em `.wc-nav-anchors` (0 quando em `slot`); o layout usa em `scroll-margin-top` |

### O que o app precisa desenhar

- **Cores, fontes, raios, separadores e linhas-guia.** Para as linhas-guia, use `.wc-nav-children` com `--depth`.
- **O fundo das linhas sticky** (`.wc-nav-row[data-open="true"]`). Sem fundo, os filhos aparecem por baixo delas.
- **O separador do breadcrumb** (por exemplo, `.wc-nav-crumbs li + li::before { content: "/" }`).
- **Animações:** a entrada do drawer, a troca de nível e a transição de página (o `IosBar` e o `SectionTabs` marcam `data-vt="back|fwd"` nos links).
- **O container:** onde a sidebar fica, a largura e a rolagem. A árvore não rola sozinha.

## Decisões de design

1. Um mapa, várias superfícies. Nenhuma superfície tem lista própria de links.
2. A permissão fica declarada no nó e é avaliada por uma função só, então nenhum item leva a uma seção vazia.
3. Abas, seções e sub-páginas são nós do mesmo mapa, não componentes de cada tela.
4. O ponto de status só aparece em estados que pedem atenção; um item saudável não tem ponto.
5. Escreva um teste para garantir que todo `nav.paths()` tem rota no seu router.
