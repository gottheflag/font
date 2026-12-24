/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Cursor } from "../binary/cursor.js";

const POINTS_ARE_WORDS = 0x80;
const POINT_RUN_COUNT_MASK = 0x7F;

const DELTAS_ARE_ZERO = 0x80;
const DELTAS_ARE_WORDS = 0x40;
const DELTA_RUN_COUNT_MASK = 0x3F;

/**
 * Read packed point numbers; `null` means "all points".
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/otvarcommonformats#packed-point-numbers
 * | Packed point numbers}
 */
export function readPackedPoints(cursor: Cursor): number[] | null {
	let count = cursor.u8();

	if (count === 0) {
		return null;
	}

	if (count & POINTS_ARE_WORDS) {
		count = ((count & POINT_RUN_COUNT_MASK) << 8) | cursor.u8();
	}

	const points: number[] = [];
	let point = 0;

	while (points.length < count) {
		const control = cursor.u8();
		const run = (control & POINT_RUN_COUNT_MASK) + 1;

		for (let i = 0; i < run && points.length < count; i++) {
			point += control & POINTS_ARE_WORDS ? cursor.u16() : cursor.u8();
			points.push(point);
		}
	}

	return points;
}

/**
 * Read `count` packed deltas. Runs are zeros, bytes, words or (both flags set)
 * 32-bit values.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/otvarcommonformats#packed-deltas
 * | Packed deltas}
 */
export function readPackedDeltas(cursor: Cursor, count: number): number[] {
	const deltas: number[] = [];

	while (deltas.length < count) {
		const control = cursor.u8();
		const run = (control & DELTA_RUN_COUNT_MASK) + 1;
		const zero = (control & DELTAS_ARE_ZERO) !== 0;
		const words = (control & DELTAS_ARE_WORDS) !== 0;

		for (let i = 0; i < run && deltas.length < count; i++) {
			if (zero && words) {
				deltas.push(cursor.i32());
			} else if (zero) {
				deltas.push(0);
			} else if (words) {
				deltas.push(cursor.i16());
			} else {
				deltas.push(cursor.i8());
			}
		}
	}

	return deltas;
}
