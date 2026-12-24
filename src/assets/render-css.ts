/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { cssIdentifier } from "./escape.js";
import type { TemplateData } from "./types.js";

/**
 * The built-in stylesheet: `@font-face`, a base rule, and one `::before` rule
 * per glyph.
 */
export function renderCSS(data: TemplateData): string {
	const family = JSON.stringify(data.fontFamily);
	const prefix = cssIdentifier(data.prefix);

	const base = data.selector
		? `${data.selector}::before`
		: `${data.tag}[class^="${data.prefix}"]::before,\n${data.tag}[class*=" ${data.prefix}"]::before`;

	const glyphSelector = (className: string) => data.selector
		? `${data.selector}.${prefix}${className}::before`
		: `${data.tag}.${prefix}${className}::before`;

	const src = data.sources.map(s => `url("${s.url}") format("${s.format}")`).join(",\n\t\t");

	return [
		"@font-face {",
		`\tfont-family: ${family};`,
		...(src ? [ `\tsrc: ${src};` ] : []),
		"\tfont-weight: normal;",
		"\tfont-style: normal;",
		"\tfont-display: block;",
		"}",
		"",
		`${base} {`,
		`\tfont-family: ${family} !important;`,
		"\tfont-style: normal;",
		"\tfont-weight: normal !important;",
		"\tfont-variant: normal;",
		"\ttext-transform: none;",
		"\tline-height: 1;",
		"\tspeak: never;",
		"\t-webkit-font-smoothing: antialiased;",
		"\t-moz-osx-font-smoothing: grayscale;",
		"}",
		"",
		...data.glyphs.map(g => `${glyphSelector(g.className)} { content: "\\${g.hex}"; }`),
		""
	].join("\n");
}
