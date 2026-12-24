/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ResolvedFontOptions } from "../../options.js";
import type { Glyph, TTContour, TTGlyph } from "../../types.js";
import type { ViewBox } from "../svg/types.js";

/**
 * Compute metrics, apply horizontal centering, and assemble the {@link
 * TTGlyph}.
 */
export function layout(
	source: Glyph,
	contours: TTContour[],
	vb: ViewBox,
	scale: number,
	options: ResolvedFontOptions): TTGlyph {
	const advanceWidth = source.advanceWidth ?? Math.round(vb.width * scale);

	if (!Number.isInteger(advanceWidth)
		|| advanceWidth < 0
		|| advanceWidth > 0xffff) {
		throw new RangeError(`Glyph "${source.name}": advanceWidth must be an integer in [0, 65535], got ${advanceWidth}`);
	}

	if (contours.length === 0) {
		return {
			name: source.name,
			contours,
			advanceWidth,
			leftSideBearing: 0,
			xMin: 0,
			yMin: 0,
			xMax: 0,
			yMax: 0
		};
	}

	let xMin = Infinity;
	let yMin = Infinity;
	let xMax = -Infinity;
	let yMax = -Infinity;

	for (const contour of contours) {
		for (const p of contour) {
			if (p.x < xMin) {
				xMin = p.x;
			}

			if (p.x > xMax) {
				xMax = p.x;
			}

			if (p.y < yMin) {
				yMin = p.y;
			}

			if (p.y > yMax) {
				yMax = p.y;
			}
		}
	}

	if (options.centerHorizontally) {
		const dx = Math.round((advanceWidth - (xMax - xMin)) / 2) - xMin;

		if (dx !== 0) {
			for (const contour of contours) {
				for (const p of contour) {
					p.x += dx;
				}
			}

			xMin += dx;
			xMax += dx;
		}
	}

	return {
		name: source.name,
		contours,
		advanceWidth,
		leftSideBearing: xMin,
		xMin,
		yMin,
		xMax,
		yMax
	};
}
