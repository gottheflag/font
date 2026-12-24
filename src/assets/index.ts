/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Build assets: the CSS stylesheet, the HTML preview and the JSON manifest,
 * with the renderers and template data behind them.
 */

export { Asset } from "../core/asset.js";
export { CSS } from "./css.js";
export { HTML } from "./html.js";
export { Manifest } from "./manifest.js";
export { renderCSS } from "./render-css.js";
export { renderHTML } from "./render-html.js";
export { cssIdentifier } from "./escape.js";
export type { CSSOptions, HTMLOptions } from "./options.js";
export type { TemplateData, TemplateGlyph, TemplateSource } from "./types.js";
