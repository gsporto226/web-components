# web-components

Shared React components for our apps. Each component gives **behavior and structural layout**. The consuming app
**styles** it. Read this before you add or change anything here.

## The contract

### What the package owns

- Behavior: state, keyboard, ARIA, focus, search, open/close, drill-down. Accessibility primitives come from
  `react-aria-components`. Do not hand-write focus traps or Escape/click-outside handlers.
- Structural layout in `src/<family>/layout.css`: display, flex/grid, position, sticky, overflow, the indent by
  depth, and the rules that hide or show parts for behavior (for example, rows with no search match).
- Measures as layout variables with neutral defaults, named `--wc-<family>-<what>` (`--wc-nav-row-h`). The app overrides them.

### What the consumer owns

Color, background, font, font size and weight, border color and style, radius, shadow, opacity used for emphasis,
transitions, and the icons. The package CSS never sets these.

The test is: if leaving a rule out breaks the behavior, the rule belongs to the package. If it only changes the
look, it belongs to the app. Guide lines and dividers are in-between: the package positions them with
`currentColor`, and the app picks the color.

### The styling contract

- Every element the app may style has a stable class `.wc-<family>-<part>` (`.wc-nav-tree`, `.wc-nav-row`).
- State goes in `data-*` attributes, never in extra classes: `data-open`, `data-active`, `data-match`, `data-depth`,
  `data-status`. This is the same model React Aria uses.
- The family README lists every class, attribute and variable. A class, attribute or variable that is not
  listed there is not part of the contract.
- Renaming or removing a listed class, attribute or variable is a breaking change: bump the major version and
  write it in CHANGELOG.md.

### Content and data come from the app

- Icons: the app passes its own `Icon` component through the provider. No icon font or SVG set ships here.
- Data: components never fetch. A family defines an adapter (`NavProvider`) whose hooks the app implements
  with its own data layer.
- Labels in English by default, and every user-visible string can be overridden by a prop.

## Adding a component

1. It needs a second app. A component used by one app stays in that app.
2. It belongs to a family folder `src/<family>/` (`nav/`, …). Pure logic that does not need React goes in
   `core.ts` and has unit tests.
3. Each file starts with a header comment that explains its design choices.
4. Its entry in the family README covers what it is for, how to use it, when not to use it, what not to turn it
   into, and its styling contract.
5. The family gets a subpath export in `package.json` (`./<family>`, `./<family>/layout.css`). The root README
   lists the families.
6. The playground shows it with the example theme. The example theme lives in `playground/`, never in `src/`.

## Changing a component

- Change it when an app needs the change. Do not add a flag for a single caller; build that case in the app.
- When a component changes, update its header comment and README entry in the same commit.

## Checks

Run these before you commit:

```sh
npm run typecheck
npm test
```

`src/css-contract.test.ts` fails if a CSS file in `src/` sets a property the consumer owns. Do not widen its
allowed list to get a rule through. Move the rule to the app or to the playground theme instead.

## Releases

Consumers pin a tag (`github:gsporto226/web-components#v0.2.0`). Follow semver and add an entry to CHANGELOG.md
for every tag.
