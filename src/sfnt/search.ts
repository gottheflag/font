/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * `searchRange`, `entrySelector`, `rangeShift` for binary-searchable arrays.
 */
export function binarySearchParams(count: number, unitSize: number): {
	searchRange: number;
	entrySelector: number;
	rangeShift: number;
} {
	let entrySelector = 0;

	while ((1 << (entrySelector + 1)) <= count) {
		entrySelector++;
	}

	const searchRange = (1 << entrySelector) * unitSize;

	return {
		searchRange,
		entrySelector,
		rangeShift: count * unitSize - searchRange
	};
}
