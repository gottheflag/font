/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { escapeHTML } from "./escape.js";
import type { TemplateData } from "./types.js";

/**
 * The built-in preview page: a searchable grid of every glyph with its class
 * and code point.
 */
export function renderHTML(
	data: TemplateData,
	title = data.fontFamily
): string {
	const family = escapeHTML(JSON.stringify(data.fontFamily));
	const src = data.sources.map(s => `url("${escapeHTML(s.url)}") format("${s.format}")`).join(", ");

	const cards = data.glyphs.map(g => {
		const className = escapeHTML(`${data.prefix}${g.name}`);
		const snippet = escapeHTML(`<${data.tag} class="${data.prefix}${g.name}"></${data.tag}>`);

		return `\t\t<li data-name="${escapeHTML(g.name)}">
			<span class="glyph">&#x${g.hex};</span>
			<button type="button" data-copy="${snippet}" title="Copy HTML">${className}</button>
			<code>U+${g.hex.toUpperCase()}</code>
		</li>`;
	}).join("\n");

	return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title>${escapeHTML(title)}</title>
	<style>
		@font-face { font-family: ${family}; src: ${src}; font-display: block }
		:root { color-scheme: light dark; --line: color-mix(in srgb, currentColor 15%, transparent) }
		* { box-sizing: border-box }
		body { margin: 0; font: 14px/1.4 system-ui, sans-serif }
		header { position: sticky; top: 0; display: flex; gap: 1rem; align-items: center; padding: 1rem 1.5rem; background: Canvas; border-bottom: 1px solid var(--line) }
		h1 { margin: 0; font-size: 1.1rem }
		header span { opacity: .6 }
		input { margin-left: auto; padding: .45rem .7rem; min-width: 14rem; font: inherit; border: 1px solid var(--line); border-radius: 6px; background: transparent; color: inherit }
		ul { list-style: none; margin: 0; padding: 1.5rem; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: .75rem }
		li { display: flex; flex-direction: column; align-items: center; gap: .4rem; padding: 1rem .5rem; border: 1px solid var(--line); border-radius: 8px }
		li[hidden] { display: none }
		.glyph { font-family: ${family}; font-size: 32px; line-height: 1 }
		button { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0; font: inherit; color: inherit; background: none; border: 0; cursor: pointer }
		button:hover { text-decoration: underline }
		code { font-size: 12px; opacity: .6 }
	</style>
</head>
<body>
	<header>
		<h1>${escapeHTML(title)}</h1>
		<span>${data.glyphs.length} glyphs</span>
		<input type="search" placeholder="Search…" aria-label="Search glyphs">
	</header>
	<ul>
${cards}
	</ul>
	<script>
		const items = [...document.querySelectorAll("li")];
		document.querySelector("input").addEventListener("input", e => {
			const q = e.target.value.trim().toLowerCase();
			for (const li of items) li.hidden = q !== "" && !li.dataset.name.toLowerCase().includes(q);
		});
		document.addEventListener("click", e => {
			const text = e.target.closest("[data-copy]")?.dataset.copy;
			if (text) navigator.clipboard?.writeText(text);
		});
	</script>
</body>
</html>
`;
}
