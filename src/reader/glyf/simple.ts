/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Points } from "./types.js";

const ON_CURVE = 0x01;
const X_SHORT = 0x02;
const Y_SHORT = 0x04;
const REPEAT = 0x08;
const X_SAME_OR_POSITIVE = 0x10;
const Y_SAME_OR_POSITIVE = 0x20;

/** Read one coordinate array (x or y) of a simple glyph. */
function coordinates(
	view: DataView,
	at: number,
	flags: Uint8Array,
	short: number,
	same: number,
	into: number[]
): number {
	let value = 0;

	for (const flag of flags) {
		if (flag & short) {
			const delta = view.getUint8(at++);

			value += flag & same ? delta : -delta;
		} else if (!(flag & same)) {
			value += view.getInt16(at);
			at += 2;
		}

		into.push(value);
	}

	return at;
}

/**
 * Points of a simple glyph whose data starts at `offset` (the `glyf` header).
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/glyf#simple-glyph-description
 * | Simple glyph description}
 */
export function readSimple(
	view: DataView,
	offset: number,
	contours: number
): Points {
	const ends: number[] = [];
	let at = offset + 10;

	for (let i = 0; i < contours; i++) {
		ends.push(view.getUint16(at));
		at += 2;
	}

	const count = contours > 0 ? ends[ contours - 1 ] + 1 : 0;

	at += 2 + view.getUint16(at);

	const flags = new Uint8Array(count);

	for (let i = 0; i < count;) {
		const flag = view.getUint8(at++);

		flags[ i++ ] = flag;

		if (flag & REPEAT) {
			let repeat = view.getUint8(at++);

			while (repeat-- > 0 && i < count) {
				flags[ i++ ] = flag;
			}
		}
	}

	const x: number[] = [];
	const y: number[] = [];

	at = coordinates(view, at, flags, X_SHORT, X_SAME_OR_POSITIVE, x);
	coordinates(view, at, flags, Y_SHORT, Y_SAME_OR_POSITIVE, y);

	return {
		x,
		y,
		on: Array.from(flags, flag => (flag & ON_CURVE) !== 0),
		ends
	};
}
