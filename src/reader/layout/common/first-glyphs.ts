/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { coverageGlyphs } from "./coverage.js";
import { resolveExtension } from "./extension.js";
import type { Lookup } from "./types.js";

/** Offset of the Coverage table that decides where a subtable can apply. */
function firstCoverage(
	view: DataView,
	type: number,
	subtable: number,
	contextual: [ number, number ]
): number {
	const format = view.getUint16(subtable);

	if (type === contextual[ 0 ] && format === 3) {
		return subtable + view.getUint16(subtable + 6);
	}

	if (type === contextual[ 1 ] && format === 3) {
		const backtrack = view.getUint16(subtable + 2);

		return subtable + view.getUint16(subtable + 6 + backtrack * 2);
	}

	return subtable + view.getUint16(subtable + 2);
}

/**
 * The glyphs a lookup can start applying at: the union of its subtables' first
 * coverages. Lets the shaper skip glyphs without trying each subtable, like
 * HarfBuzz's lookup accelerators.
 *
 * @param gpos - GPOS numbering (context 7/8, extension 9) instead of GSUB's
 * (5/6, 7).
 */
export function firstGlyphs(
	view: DataView,
	lookup: Lookup,
	gpos: boolean
): Set<number> {
	const glyphs = new Set<number>();
	const extension = gpos ? 9 : 7;
	const contextual: [ number, number ] = gpos ? [ 7, 8 ] : [ 5, 6 ];

	for (const offset of lookup.subtables) {
		const [ type, subtable ] = resolveExtension(
			view,
			lookup.type,
			offset,
			extension
		);

		coverageGlyphs(
			view,
			firstCoverage(view, type, subtable, contextual),
			glyphs
		);
	}

	return glyphs;
}
