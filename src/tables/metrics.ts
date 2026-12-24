/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TTGlyph } from "../types.js";
import type { FontMetrics } from "./types.js";

/**
 * @param glyphs All glyphs except `.notdef`.
 * @param notdefAdvance Advance width of `.notdef`.
 * @internal
 */
export function computeMetrics(
	glyphs: TTGlyph[],
	notdefAdvance: number
): FontMetrics {
	const outlined = glyphs.filter(g => g.contours.length > 0);
	const advances = [ notdefAdvance, ...glyphs.map(g => g.advanceWidth) ];
	const nonZero = advances.filter(a => a > 0);

	const metrics: FontMetrics = {
		xMin: 0,
		yMin: 0,
		xMax: 0,
		yMax: 0,
		advanceWidthMax: Math.max(...advances),
		minLeftSideBearing: 0,
		minRightSideBearing: 0,
		xMaxExtent: 0,
		averageAdvanceWidth: nonZero.length
			? Math.round(nonZero.reduce((a, b) => a + b, 0) / nonZero.length)
			: 0,
		maxPoints: 0,
		maxContours: 0
	};

	if (outlined.length > 0) {
		metrics.xMin = Math.min(...outlined.map(g => g.xMin));
		metrics.yMin = Math.min(...outlined.map(g => g.yMin));
		metrics.xMax = Math.max(...outlined.map(g => g.xMax));
		metrics.yMax = Math.max(...outlined.map(g => g.yMax));
		metrics.minLeftSideBearing = Math.min(...outlined.map(g => g.leftSideBearing));
		metrics.minRightSideBearing = Math.min(...outlined.map(g => g.advanceWidth
			- g.leftSideBearing
			- (g.xMax - g.xMin)));
		metrics.xMaxExtent = Math.max(...outlined.map(g => g.leftSideBearing + (g.xMax - g.xMin)));
	}

	for (const glyph of glyphs) {
		const points = glyph.contours.reduce((n, c) => n + c.length, 0);

		metrics.maxPoints = Math.max(metrics.maxPoints, points);
		metrics.maxContours = Math.max(
			metrics.maxContours,
			glyph.contours.length
		);
	}

	return metrics;
}
