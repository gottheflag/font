/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { lookup } from "./lookup.js";
import type { Subtable } from "./types.js";

/** Highest Unicode code point. */
const MAX_CODE = 0x10FFFF;

/** The code ranges a subtable declares, unmerged. */
function ranges(subtable: Subtable): [ number, number ][] {
	const { view } = subtable;

	switch (subtable.format) {
		case 0:
			return [ [ 0, 255 ] ];
		case 4: {
			const segments = view.getUint16(6) >> 1;
			const found: [ number, number ][] = [];

			for (let i = 0; i < segments; i++) {
				found.push([
					view.getUint16(16 + segments * 2 + i * 2),
					view.getUint16(14 + i * 2)
				]);
			}

			return found;
		}
		case 6: {
			const first = view.getUint16(6);

			return [ [ first, first + view.getUint16(8) - 1 ] ];
		}
		case 10: {
			const first = view.getUint32(12);

			return [ [ first, first + view.getUint32(16) - 1 ] ];
		}
		case 12:
		case 13: {
			const count = Math.min(
				view.getUint32(12),
				Math.floor((view.byteLength - 16) / 12)
			);

			const found: [ number, number ][] = [];

			for (let i = 0; i < count; i++) {
				found.push([
					view.getUint32(16 + i * 12),
					view.getUint32(20 + i * 12)
				]);
			}

			return found;
		}
		default:
			return [];
	}
}

/**
 * Every mapped code point of the subtable, ascending and unique.
 *
 * @remarks
 * Ranges are clamped to Unicode and merged first, so a damaged subtable can't
 * make this loop over more than the 1.1 million code points.
 */
export function enumerate(subtable: Subtable): number[] {
	const merged: [ number, number ][] = [];

	const sorted = ranges(subtable)
		.map(([ start, end ]): [ number, number ] => [
			Math.max(0, start),
			Math.min(MAX_CODE, end)
		])
		.filter(([ start, end ]) => start <= end)
		.sort((a, b) => a[ 0 ] - b[ 0 ]);

	for (const range of sorted) {
		const last = merged[ merged.length - 1 ];

		if (last && range[ 0 ] <= last[ 1 ] + 1) {
			last[ 1 ] = Math.max(last[ 1 ], range[ 1 ]);
		} else {
			merged.push([ ...range ]);
		}
	}

	const codes: number[] = [];

	for (const [ start, end ] of merged) {
		for (let code = start; code <= end; code++) {
			if (lookup(subtable, code) !== 0) {
				codes.push(code);
			}
		}
	}

	return codes;
}
