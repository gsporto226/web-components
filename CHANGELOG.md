# Changelog

## 0.2.0

### Changed (breaking)
- O pacote não traz mais visual. `nav.css` e `tokens.css` saíram; `nav/layout.css` tem só o layout estrutural.
  O app estiliza pelo contrato descrito em `src/nav/README.md`.
- Classes renomeadas para `.wc-nav-*`. O estado agora fica em atributos (`aria-current`, `data-open`, `data-kind`,
  `data-depth`, `data-match`, `data-status`…), não em classes (`.active`, `.mono`).
- O slot da barra de celular passou de `#ios-bar-end` para `#wc-nav-bar-end`.

## 0.1.0
- Primeira versão: a navegação extraída do Terrafy.
