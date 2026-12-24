/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AxisRecord, Coordinates } from "./types.js";

/** Round to the nearest 2.14 fixed-point value. */
function f2dot14(value: number): number {
	return Math.round(value * 16384) / 16384;
}

/** Default normalization: min → -1, default → 0, max → 1, clamped. */
function normalizeValue(value: number, axis: AxisRecord): number {
	const v = Math.min(Math.max(value, axis.min), axis.max);

	if (v < axis.default) {
		return axis.default === axis.min
			? 0
			: (v - axis.default) / (axis.default - axis.min);
	}

	if (v > axis.default) {
		return axis.max === axis.default
			? 0
			: (v - axis.default) / (axis.max - axis.default);
	}

	return 0;
}

/** Map a normalized value through one `avar` segment map. */
function mapSegments(
	view: DataView,
	at: number,
	count: number,
	value: number
): number {
	if (count === 0) {
		return value;
	}

	const from = (i: number) => view.getInt16(at + i * 4) / 16384;
	const to = (i: number) => view.getInt16(at + i * 4 + 2) / 16384;

	if (value <= from(0)) {
		return value - from(0) + to(0);
	}

	for (let i = 1; i < count; i++) {
		if (value <= from(i)) {
			const a = from(i - 1);
			const b = from(i);

			if (b === a) {
				return to(i);
			}

			return to(i - 1) + (value - a) * (to(i) - to(i - 1)) / (b - a);
		}
	}

	return value - from(count - 1) + to(count - 1);
}

/**
 * Turn user-space axis values into normalized coordinates: the default
 * normalization, then the `avar` segment maps when the font has them, then
 * rounding to 2.14 fixed point as the specification requires.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/otvaroverview#coordinate-scales-and-normalization
 * | Coordinate scales and normalization}
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/avar
 * | avar}
 */
export function normalize(
	values: readonly number[],
	axes: readonly AxisRecord[],
	avar: DataView | null
): Coordinates {
	const coordinates = axes.map((axis, i) => normalizeValue(
		values[ i ],
		axis
	));

	if (avar && avar.getUint16(0) === 1) {
		let at = 8;

		for (let i = 0; i < axes.length && at + 2 <= avar.byteLength; i++) {
			const count = avar.getUint16(at);

			coordinates[ i ] = mapSegments(
				avar,
				at + 2,
				count,
				coordinates[ i ]
			);
			at += 2 + count * 4;
		}
	}

	return coordinates.map(f2dot14);
}
