/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * OpenType table checksum: sum of big-endian uint32 words, zero-padded to 4
 * bytes.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/otff#calculating-checksums
 * | Calculating checksums}
 */
export function checksum(data: Uint8Array): number {
	let sum = 0;
	const full = data.length - (data.length % 4);

	for (let i = 0; i < full; i += 4) {
		sum = (sum + ((data[ i ] << 24) | (data[ i + 1 ] << 16) | (data[ i + 2 ] << 8) | data[ i + 3 ])) >>> 0;
	}

	if (full < data.length) {
		let word = 0;

		for (let i = 0; i < 4; i++) {
			word = (word << 8) | (data[ full + i ] ?? 0);
		}

		sum = (sum + (word >>> 0)) >>> 0;
	}

	return sum;
}
