/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Coverage index of a glyph in the Coverage table at `offset`, or -1.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/chapter2#coverage-table
 * | Coverage table}
 */
export function coverageIndex(
	view: DataView,
	offset: number,
	glyph: number
): number {
	const format = view.getUint16(offset);
	const count = view.getUint16(offset + 2);
	let low = 0;
	let high = count - 1;

	if (format === 1) {
		while (low <= high) {
			const middle = (low + high) >> 1;
			const value = view.getUint16(offset + 4 + middle * 2);

			if (value < glyph) {
				low = middle + 1;
			} else if (value > glyph) {
				high = middle - 1;
			} else {
				return middle;
			}
		}

		return -1;
	}

	if (format === 2) {
		while (low <= high) {
			const middle = (low + high) >> 1;
			const at = offset + 4 + middle * 6;

			if (view.getUint16(at + 2) < glyph) {
				low = middle + 1;
			} else if (view.getUint16(at) > glyph) {
				high = middle - 1;
			} else {
				return view.getUint16(at + 4) + glyph - view.getUint16(at);
			}
		}
	}

	return -1;
}

/** Every glyph listed in the Coverage table at `offset`. */
export function coverageGlyphs(
	view: DataView,
	offset: number,
	into: Set<number>
): void {
	const format = view.getUint16(offset);
	const count = view.getUint16(offset + 2);

	if (format === 1) {
		for (let i = 0; i < count; i++) {
			into.add(view.getUint16(offset + 4 + i * 2));
		}
	} else if (format === 2) {
		for (let i = 0; i < count; i++) {
			const at = offset + 4 + i * 6;

			for (let g = view.getUint16(at); g <= view.getUint16(at + 2); g++) {
				into.add(g);
			}
		}
	}
}
