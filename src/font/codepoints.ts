/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ResolvedFontOptions } from "../options.js";
import type { CodepointRange, Glyph } from "../types.js";

/** Default code point range: the BMP Private Use Area. */
export const PRIVATE_USE_AREA: CodepointRange = {
	start: 0xE000,
	end: 0xF8FF
};

function isValidCodepoint(cp: number): boolean {
	return Number.isInteger(cp)
		&& cp >= 0x20
		&& cp <= 0x10FFFF
		&& (cp < 0xD800 || cp > 0xDFFF)
		&& cp !== 0xFFFE
		&& cp !== 0xFFFF;
}

/**
 * Fixed code points first, then the next free code point of the range for the
 * rest, in glyph order.
 */
export function assignCodepoints(
	glyphs: Glyph[],
	options: ResolvedFontOptions
): Record<string, number> {
	const codepoints: Record<string, number> = {};
	const used = new Map<number, string>();

	for (const glyph of glyphs) {
		if (!glyph.name || typeof glyph.name !== "string") {
			throw new Error("Every glyph needs a non-empty name");
		}

		if (Object.hasOwn(codepoints, glyph.name)) {
			throw new Error(`Duplicate glyph name "${glyph.name}"`);
		}

		codepoints[ glyph.name ] = -1;

		if (glyph.codepoint != null) {
			if (!isValidCodepoint(glyph.codepoint)) {
				throw new RangeError(`Glyph "${glyph.name}": invalid code point ${glyph.codepoint}`);
			}

			const other = used.get(glyph.codepoint);

			if (other) {
				throw new Error(`Glyphs "${other}" and "${glyph.name}" share code point U+${glyph.codepoint.toString(16).toUpperCase()}`);
			}

			used.set(glyph.codepoint, glyph.name);
			codepoints[ glyph.name ] = glyph.codepoint;
		}
	}

	let next = options.codepoints.start;

	for (const glyph of glyphs) {
		if (codepoints[ glyph.name ] !== -1) {
			continue;
		}

		while (next <= options.codepoints.end
			&& (used.has(next) || !isValidCodepoint(next))) {
			next++;
		}

		if (next > options.codepoints.end) {
			const range = options.codepoints.end - options.codepoints.start + 1;

			throw new RangeError(`Not enough code points: the range holds ${range}, but ${glyphs.length} glyphs need one`);
		}

		used.set(next, glyph.name);
		codepoints[ glyph.name ] = next++;
	}

	return codepoints;
}
