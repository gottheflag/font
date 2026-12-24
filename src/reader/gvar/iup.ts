/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Interpolate one coordinate of an untouched point between two touched ones.
 */
function infer(
	p: number,
	a: number,
	b: number,
	da: number,
	db: number
): number {
	if (a === b) {
		return da === db ? da : 0;
	}

	if (a > b) {
		[ a, b ] = [ b, a ];
		[ da, db ] = [ db, da ];
	}

	if (p <= a) {
		return da;
	}

	if (p >= b) {
		return db;
	}

	return da + (p - a) * (db - da) / (b - a);
}

/**
 * Infer the deltas of the points a variation leaves out ("interpolate untouched
 * points"), contour by contour, from the original coordinates.
 *
 * @param touched - Which points have explicit deltas; the others are filled
 * in place in `dx` and `dy`.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/gvar#inferred-deltas-for-un-referenced-point-numbers
 * | Inferred deltas}
 */
export function interpolateUntouched(
	x: readonly number[],
	y: readonly number[],
	ends: readonly number[],
	touched: readonly boolean[],
	dx: number[],
	dy: number[]
): void {
	let first = 0;

	for (const last of ends) {
		const marked: number[] = [];

		for (let i = first; i <= last; i++) {
			if (touched[ i ]) {
				marked.push(i);
			}
		}

		if (marked.length > 0 && marked.length < last - first + 1) {
			for (let m = 0; m < marked.length; m++) {
				const a = marked[ m ];
				const b = marked[ (m + 1) % marked.length ];
				const size = last - first + 1;

				// Untouched points strictly between a and b, wrapping around.
				for (let i = (a
					- first
					+ 1) % size + first; i !== b; i = (i
						- first
						+ 1) % size + first) {
					dx[ i ] = infer(x[ i ], x[ a ], x[ b ], dx[ a ], dx[ b ]);
					dy[ i ] = infer(y[ i ], y[ a ], y[ b ], dy[ a ], dy[ b ]);
				}
			}
		}

		first = last + 1;
	}
}
