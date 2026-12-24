/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Coordinates, Region } from "./types.js";

/**
 * How much a variation applies at `coordinates`: the product over axes of a
 * tent that is 1 at the peak and 0 at the start and end.
 *
 * @remarks
 * Axes whose peak is 0 don't constrain. Malformed ranges (start after peak,
 * peak after end, or a range crossing 0) are ignored, as in fontTools and
 * HarfBuzz.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/otvaroverview#algorithm-for-interpolation-of-instance-values
 * | Interpolation of instance values}
 */
export function regionScalar(coordinates: Coordinates, region: Region): number {
	let scalar = 1;

	for (let i = 0; i < region.peak.length; i++) {
		const peak = region.peak[ i ];

		if (peak === 0) {
			continue;
		}

		const start = region.start[ i ];
		const end = region.end[ i ];
		const v = coordinates[ i ] ?? 0;

		if (start > peak || peak > end || (start < 0 && end > 0)) {
			continue;
		}

		if (v === peak) {
			continue;
		}

		if (v <= start || v >= end) {
			return 0;
		}

		scalar *= v < peak
			? (v - start) / (peak - start)
			: (end - v) / (end - peak);
	}

	return scalar;
}
