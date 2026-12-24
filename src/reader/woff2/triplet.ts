/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/** `value` with the sign given by bit 0 of `flag` (set = positive). */
function signed(flag: number, value: number): number {
	return flag & 1 ? value : -value;
}

/**
 * Decode one point delta of the triplet encoding.
 *
 * @param flag - The point's flag byte without its on-curve bit.
 * @param data - The glyph stream.
 * @param at - Offset of the point's data bytes.
 * @returns `[ dx, dy, bytes read ]`.
 *
 * @see {@link https://www.w3.org/TR/WOFF2/#triplet_decoding | Triplet
 * encoding}
 */
export function decodeTriplet(
	flag: number,
	data: DataView,
	at: number
): [ number, number, number ] {
	const b = (i: number) => data.getUint8(at + i);

	if (flag < 10) {
		return [ 0, signed(flag, ((flag & 14) << 7) + b(0)), 1 ];
	}

	if (flag < 20) {
		return [ signed(flag, (((flag - 10) & 14) << 7) + b(0)), 0, 1 ];
	}

	if (flag < 84) {
		const b0 = flag - 20;
		const b1 = b(0);

		return [
			signed(flag, 1 + (b0 & 0x30) + (b1 >> 4)),
			signed(flag >> 1, 1 + ((b0 & 0x0c) << 2) + (b1 & 0x0f)),
			1
		];
	}

	if (flag < 120) {
		const b0 = flag - 84;

		return [
			signed(flag, 1 + (Math.floor(b0 / 12) << 8) + b(0)),
			signed(flag >> 1, 1 + (((b0 % 12) >> 2) << 8) + b(1)),
			2
		];
	}

	if (flag < 124) {
		const b1 = b(1);

		return [
			signed(flag, (b(0) << 4) + (b1 >> 4)),
			signed(flag >> 1, ((b1 & 0x0f) << 8) + b(2)),
			3
		];
	}

	return [
		signed(flag, (b(0) << 8) + b(1)),
		signed(flag >> 1, (b(2) << 8) + b(3)),
		4
	];
}
