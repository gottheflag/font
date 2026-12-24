/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { coverageIndex } from "../common/coverage.js";
import type { LayoutContext } from "../types.js";

/**
 * The substitute of a glyph in a single substitution subtable (GSUB 1), or -1
 * when the subtable doesn't cover it.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/gsub#lookuptype-1-single-substitution-subtable
 * | Single substitution}
 */
export function singleSubstitute(
	context: LayoutContext,
	subtable: number,
	glyph: number
): number {
	const { view } = context;

	const index = coverageIndex(
		view,
		subtable + view.getUint16(subtable + 2),
		glyph
	);

	if (index < 0) {
		return -1;
	}

	if (view.getUint16(subtable) === 1) {
		return (glyph + view.getInt16(subtable + 4)) & 0xFFFF;
	}

	return index < view.getUint16(subtable + 4)
		? view.getUint16(subtable + 6 + index * 2)
		: -1;
}
