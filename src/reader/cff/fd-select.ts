/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Font DICT index of a glyph in a CID-keyed or CFF2 font.
 *
 * @see {@link
 * https://adobe-type-tools.github.io/font-tech-notes/pdfs/5176.CFF.pdf
 * | CFF specification, FDSelect}
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/cff2#fdselect
 * | CFF2 FDSelect format 4}
 */
export function selectFont(
	view: DataView,
	offset: number,
	glyph: number
): number {
	const format = view.getUint8(offset);

	if (format === 0) {
		return view.getUint8(offset + 1 + glyph);
	}

	const wide = format === 4;

	const ranges = wide
		? view.getUint32(offset + 1)
		: view.getUint16(offset + 1);

	const size = wide ? 6 : 3;
	const first = offset + (wide ? 5 : 3);
	let low = 0;
	let high = ranges - 1;

	// Range i covers glyphs from its first glyph to the next range's first.
	while (low <= high) {
		const middle = (low + high) >> 1;
		const at = first + middle * size;
		const start = wide ? view.getUint32(at) : view.getUint16(at);

		const next = wide
			? view.getUint32(at + size)
			: view.getUint16(at + size);

		if (glyph < start) {
			high = middle - 1;
		} else if (glyph >= next) {
			low = middle + 1;
		} else {
			return wide ? view.getUint16(at + 4) : view.getUint8(at + 2);
		}
	}

	return 0;
}
