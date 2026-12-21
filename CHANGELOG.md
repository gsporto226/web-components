# Changelog

## 0.3.0

### Added
- `AnchorLayout`: a página como as suas âncoras, com chips, scroll spy e `slot` para a linha de chips. Classes
  `.wc-nav-anchors`, `.wc-nav-anchor*`; variável `--wc-nav-chips-h`.
- `useSearchShortcut` e `useLinkTransitions`: os comportamentos do shell em volta da navegação.
- Playground (`npm run play`) com um tema de exemplo completo (`playground/theme.css`).
- `react-dom` passa a ser peer dependency (o `AnchorLayout` usa portal).

## 0.2.0

### Changed (breaking)
- O pacote não traz mais visual. `nav.css` e `tokens.css` saíram; `nav/layout.css` tem só o layout estrutural.
  O app estiliza pelo contrato descrito em `src/nav/README.md`.
- Classes renomeadas para `.wc-nav-*`. O estado agora fica em atributos (`aria-current`, `data-open`, `data-kind`,
  `data-depth`, `data-match`, `data-status`…), não em classes (`.active`, `.mono`).
- O slot da barra de celular passou de `#ios-bar-end` para `#wc-nav-bar-end`.

## 0.1.0
- Primeira versão: a navegação extraída do Terrafy.
