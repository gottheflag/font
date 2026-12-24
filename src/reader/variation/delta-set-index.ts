/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Map an index (a glyph, usually) to its `[ outer, inner ]` delta-set index.
 *
 * @remarks
 * Indices past the end of the map use its last entry. Without a map (offset 0),
 * the index is the inner index of data subtable 0.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/otvarcommonformats#associating-target-items-to-variation-data
 * | Delta-set index map}
 */
export function deltaSetIndex(
	view: DataView,
	offset: number,
	index: number
): [ number, number ] {
	if (offset === 0) {
		return [ 0, index ];
	}

	const format = view.getUint8(offset);
	const entryFormat = view.getUint8(offset + 1);

	const count = format === 0
		? view.getUint16(offset + 2)
		: view.getUint32(offset + 2);

	const first = offset + (format === 0 ? 4 : 6);
	const size = ((entryFormat >> 4) & 3) + 1;
	const innerBits = (entryFormat & 0x0F) + 1;

	if (count === 0) {
		return [ 0, index ];
	}

	const at = first + Math.min(index, count - 1) * size;
	let entry = 0;

	for (let i = 0; i < size; i++) {
		entry = entry * 256 + view.getUint8(at + i);
	}

	const inner = entry % 2 ** innerBits;

	return [ Math.floor(entry / 2 ** innerBits), inner ];
}
