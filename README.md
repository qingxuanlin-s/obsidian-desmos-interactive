# Desmos Interactive

An Obsidian plugin that turns concise LaTeX equation blocks into a **live Desmos graphing calculator**. Unlike the original `Desmos` plugin, it does not replace the calculator with a static SVG: hover, zoom, pan, inspect points, edit expressions, and use sliders in place.

## Install locally

1. Run `npm install && npm run build` in this folder.
2. Copy this folder to `<vault>/.obsidian/plugins/desmos-interactive/`.
3. In Obsidian, enable **Desmos Interactive** under **Settings → Community plugins**.

The plugin loads the official Desmos embedding API at runtime, so an internet connection is required. It ships with Desmos' public development API key for local testing. For a distributed plugin or vault, set your own key under **Settings → Desmos Interactive**.

## Concise interactive graphs

Use `desmos-interactive`. Put optional graph settings before `---`; put one equation per line after it.

````markdown
```desmos-interactive
left=-5
right=5
top=6
bottom=-4
height=460
---
y=x+2|x<0|blue
y=x^2-1|x>=0|red
```
````

After an equation, `|` introduces modifiers. Supported modifiers are:

- Restrictions: `x<0`, `x>=0`, `0<x<3`
- Colors: `red`, `blue`, `green`, `purple`, `orange`, or a hex color such as `#42ddf5`
- Line styles: `solid`, `dashed`, `dotted`
- Point styles: `point`, `open`, `cross`
- `hidden` and `label:Your label`

Use `\\left|x\\right|` rather than `|x|` if an equation also needs `|` modifiers.

The supported graph settings are `left`, `right`, `top`, `bottom`, `height`, `expressions`, `keypad`, `zoomButtons`, `lockViewport`, `grid`, `xAxisNumbers`, `yAxisNumbers`, and `degreeMode`.

## Editing and persistence

For `desmos-interactive` blocks, changes made in the Desmos expression list are written back to the Markdown block after you leave the graph. This preserves the graph after a reload without interrupting an active edit. `desmos-live` JSON snapshots remain read-only.

## Full Desmos state

For a graph that already exists in Desmos, paste the JSON returned by `Calc.getState()` into a `desmos-live` block. This preserves folders, sliders, styles, viewport, and every other part of the Desmos state.

````markdown
```desmos-live
{ "version": 11, "expressions": { "list": [] } }
```
````

`desmos-live` blocks preserve the pasted state as the source of truth. Use `desmos-interactive` when you want equation-list edits to write back to Markdown.
