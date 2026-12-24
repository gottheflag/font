/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { coverageIndex } from "../common/coverage.js";
import { LIGATURE, MARK } from "../common/flags.js";
import type { Lookup } from "../common/types.js";
import { step } from "../skip.js";
import type { LayoutContext } from "../types.js";

/**
 * Merge the clusters of `[ start, end ]` to their minimum, widened to whole
 * clusters on both sides (as HarfBuzz's `merge_clusters`).
 */
export function mergeClusters(
	context: LayoutContext,
	start: number,
	end: number
): void {
	const { buffer } = context;
	let cluster = Infinity;

	while (end + 1 < buffer.length
		&& buffer[ end + 1 ].cluster === buffer[ end ].cluster) {
		end++;
	}

	while (start > 0
		&& buffer[ start - 1 ].cluster === buffer[ start ].cluster) {
		start--;
	}

	for (let i = start; i <= end; i++) {
		cluster = Math.min(cluster, buffer[ i ].cluster);
	}

	for (let i = start; i <= end; i++) {
		buffer[ i ].cluster = cluster;
	}
}

/**
 * Apply a ligature substitution subtable (GSUB 4) at `at`: the first ligature
 * whose components follow replaces them. Marks skipped between components stay,
 * tagged with the component they follow so GPOS can attach them to it. Returns
 * the position after the ligature, or -1.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/gsub#lookuptype-4-ligature-substitution-subtable
 * | Ligature substitution}
 */
export function applyLigature(
	context: LayoutContext,
	subtable: number,
	at: number,
	lookup: Lookup,
	mask: number
): number {
	const { view, buffer } = context;

	const index = coverageIndex(
		view,
		subtable + view.getUint16(subtable + 2),
		buffer[ at ].glyph
	);

	if (index < 0 || index >= view.getUint16(subtable + 4)) {
		return -1;
	}

	const set = subtable + view.getUint16(subtable + 6 + index * 2);

	for (let l = 0; l < view.getUint16(set); l++) {
		const ligature = set + view.getUint16(set + 2 + l * 2);
		const count = view.getUint16(ligature + 2);
		const positions = [ at ];
		let current = at;

		for (let c = 1; c < count; c++) {
			current = step(
				context,
				current,
				1,
				lookup.flag,
				lookup.markSet,
				mask
			);

			if (current < 0
				|| buffer[ current ].glyph !== view.getUint16(ligature
					+ 4
					+ (c - 1) * 2)) {
				break;
			}

			positions.push(current);
		}

		if (positions.length !== count) {
			continue;
		}

		const end = positions[ count - 1 ];
		const first = buffer[ at ];

		const isMark = (first.props & 0xFF) === MARK
			&& positions.every(p => (buffer[ p ].props & 0xFF) === MARK);

		const id = isMark ? 0 : context.nextLigature();

		mergeClusters(context, at, end);
		first.glyph = view.getUint16(ligature);
		first.props = context.props(first.glyph, isMark ? MARK : LIGATURE);
		first.ligId = id;
		first.ligComp = isMark ? 0 : count;

		// Tag the marks left between components, then drop the components.
		let component = 1;

		for (let i = at + 1; i <= end; i++) {
			if (positions.includes(i)) {
				component++;
				continue;
			}

			if (id && (buffer[ i ].props & 0xFF) === MARK) {
				buffer[ i ].ligId = id;
				buffer[ i ].ligComp = component;
			}
		}

		for (let p = count - 1; p > 0; p--) {
			buffer.splice(positions[ p ], 1);
		}

		return end + 1 - (count - 1);
	}

	return -1;
}
