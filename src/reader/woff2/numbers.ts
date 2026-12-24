/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Cursor } from "../binary/cursor.js";

/**
 * Read a `UIntBase128`: 1 to 5 bytes, 7 bits each, high bit = more follows.
 *
 * @see {@link https://www.w3.org/TR/WOFF2/#DataTypes | WOFF2 data types}
 */
export function readBase128(cursor: Cursor): number {
	let value = 0;

	for (let i = 0; i < 5; i++) {
		const byte = cursor.u8();

		if (i === 0 && byte === 0x80) {
			throw new Error("WOFF2 UIntBase128 has a leading zero");
		}

		value = value * 128 + (byte & 0x7f);

		if (!(byte & 0x80)) {
			if (value > 0xFFFFFFFF) {
				throw new Error("WOFF2 UIntBase128 overflows");
			}

			return value;
		}
	}

	throw new Error("WOFF2 UIntBase128 is longer than 5 bytes");
}

/**
 * Read a `255UInt16`: one byte for 0–252, more for larger values.
 *
 * @see {@link https://www.w3.org/TR/WOFF2/#DataTypes | WOFF2 data types}
 */
export function read255UInt16(cursor: Cursor): number {
	const code = cursor.u8();

	switch (code) {
		case 253:
			return cursor.u16();
		case 254:
			return cursor.u8() + 506;
		case 255:
			return cursor.u8() + 253;
		default:
			return code;
	}
}
