/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { enumerate } from "./enumerate.js";
import { lookup } from "./lookup.js";
import { selectSubtable } from "./select.js";
import type { CharacterMap } from "./types.js";

/** Symbol fonts store characters at U+F000 + their 8-bit code. */
const SYMBOL_BASE = 0xF000;

/**
 * Character lookup on the best subtable of a `cmap` table.
 *
 * @remarks
 * Lookups binary search the subtable directly; nothing is expanded, so a font
 * with tens of thousands of characters costs nothing until asked. For Windows
 * Symbol fonts, codes 0x20–0xFF also find their glyph at U+F020–U+F0FF, which
 * is how those fonts are typed.
 */
export function characterMap(view: DataView | null): CharacterMap {
	const subtable = selectSubtable(view);

	const symbol = subtable !== null
		&& subtable.platform === 3
		&& subtable.encoding === 0;

	return {
		subtable,
		glyphOf(codepoint: number): number {
			if (!subtable) {
				return 0;
			}

			const glyph = lookup(subtable, codepoint);

			if (glyph === 0
				&& symbol
				&& codepoint >= 0x20
				&& codepoint <= 0xFF) {
				return lookup(subtable, SYMBOL_BASE + codepoint);
			}

			return glyph;
		},
		codepoints(): number[] {
			return subtable ? enumerate(subtable) : [];
		}
	};
}
