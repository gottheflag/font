/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { HorizontalMetric } from "./types.js";

/**
 * Metrics of one glyph, read on demand.
 *
 * @remarks
 * Glyphs past `numberOfHMetrics` repeat the last advance and store only their
 * left side bearing. A missing or short table yields zeros rather than an
 * error.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/hmtx
 * | hmtx}
 */
export function readMetric(
	view: DataView | null,
	numberOfHMetrics: number,
	glyph: number
): HorizontalMetric {
	if (!view || numberOfHMetrics === 0) {
		return {
			advance: 0,
			leftSideBearing: 0
		};
	}

	const last = numberOfHMetrics - 1;
	const record = Math.min(glyph, last) * 4;
	const advance = record + 2 <= view.byteLength ? view.getUint16(record) : 0;

	if (glyph <= last) {
		const leftSideBearing = record + 4 <= view.byteLength
			? view.getInt16(record + 2)
			: 0;

		return {
			advance,
			leftSideBearing
		};
	}

	const bearing = numberOfHMetrics * 4 + (glyph - numberOfHMetrics) * 2;

	return {
		advance,
		leftSideBearing: bearing + 2 <= view.byteLength
			? view.getInt16(bearing)
			: 0
	};
}
