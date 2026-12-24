/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Offsets of the fonts inside a collection (`ttcf`) file.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/otff#ttc-header
 * | TTC header}
 */
export function collectionOffsets(view: DataView): number[] {
	const count = view.getUint32(8);

	if (12 + count * 4 > view.byteLength) {
		throw new Error("Font collection header is truncated");
	}

	const offsets: number[] = [];

	for (let i = 0; i < count; i++) {
		offsets.push(view.getUint32(12 + i * 4));
	}

	return offsets;
}
