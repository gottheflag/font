# SVG input

## Size and placement

Every SVG needs a `viewBox` (or `width` and `height`). The viewBox
**height** spans the em square: its top maps to `ascent` and its bottom to
`-descent`. Non-square viewBoxes keep their aspect ratio and get a
proportional advance width; `advanceWidth` on a glyph overrides it.

## What becomes outlines

- `<path>`, `<rect>`, `<circle>`, `<ellipse>`, `<polygon>`, `<polyline>`
  (parsed by [`@gottheflag/etch`](https://github.com/gottheflag/etch)).
- Nested `<g>` with `transform` (`matrix`, `translate`, `scale`, `rotate`,
  `skewX`, `skewY`), presentation attributes and inline `style`.
- `fill-rule`: each element keeps its own rule. A font has one non-zero
  fill per glyph, so contours are oriented element by element (TrueType
  clockwise for filled areas, holes found by nesting for `evenodd`), and
  overlapping elements never cancel each other out.

## What is skipped

- Unpainted shapes: `fill="none"`, `display="none"`, `visibility="hidden"`,
  `opacity` or `fill-opacity` of `0`, and everything inside `<defs>`,
  `<clipPath>`, `<mask>`, `<symbol>` and similar containers.
- Stroke-only shapes, with a warning: outline strokes in your design tool
  first (or with `Stroke.outline` from etch).
- `<use>`, `<text>`, `<image>` and `<switch>`, with a warning.
- A malformed `transform` is ignored, with a warning; gradients, masks and
  clip paths are ignored.

## Accuracy

Cubic curves are approximated by quadratics until the exact error bound
(√3/36 × the cubic's third difference) is within `tolerance` font units;
coordinates are then rounded to integers and points that rounding makes
redundant are dropped.
