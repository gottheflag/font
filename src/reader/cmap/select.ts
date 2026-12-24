/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Subtable } from "./types.js";

/**
 * Unicode subtables in order of preference: full repertoire first, then BMP.
 * The same order as fontTools' `getBestCmap`.
 */
const UNICODE: readonly (readonly [ number, number ])[] = [
	[ 3, 10 ], [ 0, 6 ], [ 0, 4 ], [ 3, 1 ], [ 0, 3 ], [ 0, 2 ], [ 0, 1 ], [ 0, 0 ]
];

/**
 * Last resort for fonts without Unicode mappings: Windows Symbol, Mac Roman.
 */
const FALLBACK: readonly (readonly [ number, number ])[] = [
	[ 3, 0 ],
	[ 1, 0 ]
];

/** Formats the reader can look up. */
const SUPPORTED = new Set([ 0, 4, 6, 10, 12, 13 ]);

/**
 * Pick the subtable to map characters with.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/cmap
 * | cmap}
 */
export function selectSubtable(view: DataView | null): Subtable | null {
	if (!view || view.byteLength < 4) {
		return null;
	}

	const count = view.getUint16(2);
	const subtables: Subtable[] = [];

	for (let i = 0; i < count; i++) {
		const record = 4 + i * 8;

		if (record + 8 > view.byteLength) {
			break;
		}

		const offset = view.getUint32(record + 4);

		if (offset + 2 > view.byteLength) {
			continue;
		}

		const format = view.getUint16(offset);

		if (!SUPPORTED.has(format)) {
			continue;
		}

		subtables.push({
			platform: view.getUint16(record),
			encoding: view.getUint16(record + 2),
			format,
			view: new DataView(
				view.buffer,
				view.byteOffset + offset,
				view.byteLength - offset
			)
		});
	}

	for (const [ platform, encoding ] of [ ...UNICODE, ...FALLBACK ]) {
		const found = subtables.find(s => s.platform === platform
			&& s.encoding === encoding);

		if (found) {
			return found;
		}
	}

	return null;
}
