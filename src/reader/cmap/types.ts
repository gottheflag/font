/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/** The `cmap` subtable the reader picked. */
export interface Subtable {
	platform: number;
	encoding: number;
	format: number;
	/** View on the subtable, starting at its `format` field. */
	view: DataView;
}

/** Character to glyph lookup over one `cmap` subtable. */
export interface CharacterMap {
	/** The subtable in use, or `null` when the font has none that works. */
	readonly subtable: Subtable | null;

	/** Glyph index for a code point; 0 (`.notdef`) when unmapped. */
	glyphOf(codepoint: number): number;

	/** Every mapped code point, ascending. Built on each call. */
	codepoints(): number[];
}
