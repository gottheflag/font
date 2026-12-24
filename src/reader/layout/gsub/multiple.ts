/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { coverageIndex } from "../common/coverage.js";
import type { LayoutContext } from "../types.js";

/**
 * The glyphs a multiple (GSUB 2) or alternate (GSUB 3) subtable gives for a
 * glyph, or `null` when it doesn't cover it. Both store one glyph array per
 * covered glyph.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/gsub#lookuptype-2-multiple-substitution-subtable
 * | Multiple substitution}
 */
export function glyphSequence(
	context: LayoutContext,
	subtable: number,
	glyph: number
): number[] | null {
	const { view } = context;

	const index = coverageIndex(
		view,
		subtable + view.getUint16(subtable + 2),
		glyph
	);

	if (index < 0 || index >= view.getUint16(subtable + 4)) {
		return null;
	}

	const sequence = subtable + view.getUint16(subtable + 6 + index * 2);
	const count = view.getUint16(sequence);

	return Array.from(
		{ length: count },
		(_, i) => view.getUint16(sequence + 2 + i * 2)
	);
}
