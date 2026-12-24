/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Class of a glyph in the ClassDef table at `offset`; 0 when unlisted.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/chapter2#class-definition-table
 * | Class definition table}
 */
export function glyphClass(
	view: DataView,
	offset: number,
	glyph: number
): number {
	if (offset === 0) {
		return 0;
	}

	const format = view.getUint16(offset);

	if (format === 1) {
		const index = glyph - view.getUint16(offset + 2);

		return index >= 0 && index < view.getUint16(offset + 4)
			? view.getUint16(offset + 6 + index * 2)
			: 0;
	}

	if (format === 2) {
		let low = 0;
		let high = view.getUint16(offset + 2) - 1;

		while (low <= high) {
			const middle = (low + high) >> 1;
			const at = offset + 4 + middle * 6;

			if (view.getUint16(at + 2) < glyph) {
				low = middle + 1;
			} else if (view.getUint16(at) > glyph) {
				high = middle - 1;
			} else {
				return view.getUint16(at + 4);
			}
		}
	}

	return 0;
}
