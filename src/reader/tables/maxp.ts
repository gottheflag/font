/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Number of glyphs in the font.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/maxp
 * | maxp}
 */
export function readGlyphCount(view: DataView): number {
	return view.getUint16(4);
}
