/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TTPoint, TTContour } from "../../types.js";
import { signedArea, flatten } from "./polygon.js";
import type { QuadContour } from "./types.js";

const INT16_MIN = -0x8000;

const INT16_MAX = 0x7fff;

const same = (a: TTPoint, b: TTPoint) => a.x === b.x && a.y === b.y;

/**
 * Round to integer font units and drop points made redundant by rounding.
 * Returns `null` for contours that collapse to nothing.
 */
export function roundContour(contour: QuadContour): TTContour | null {
	let points: TTContour = contour.map(p => ({
		x: Math.round(p.x),
		y: Math.round(p.y),
		onCurve: p.onCurve
	}));

	let changed = true;

	while (changed && points.length > 0) {
		changed = false;

		const n = points.length;
		const kept: TTContour = [];

		for (let i = 0; i < n; i++) {
			const p = points[ i ];
			const next = points[ (i + 1) % n ];

			const prev = kept.length > 0
				? kept[ kept.length - 1 ]
				: points[ (i - 1 + n) % n ];

			// Duplicate on-curve point, or a control point sitting on an
			// adjacent on-curve point.
			if (n > 1 && next.onCurve && same(p, next)) {
				changed = true;
				continue;
			}

			if (!p.onCurve
				&& ((prev.onCurve && same(p, prev))
					|| (next.onCurve && same(p, next)))) {
				changed = true;
				continue;
			}

			kept.push(p);
		}

		points = kept;
	}

	if (points.length < 3 || !points.some(p => p.onCurve)) {
		return null;
	}

	if (signedArea(flatten(points)) === 0) {
		return null;
	}

	// TrueType needs no particular start point, but starting on-curve keeps
	// things readable.
	const first = points.findIndex(p => p.onCurve);

	if (first > 0) {
		points = [ ...points.slice(first), ...points.slice(0, first) ];
	}

	for (const p of points) {
		if (p.x < INT16_MIN
			|| p.x > INT16_MAX
			|| p.y < INT16_MIN
			|| p.y > INT16_MAX) {
			throw new RangeError(`Coordinate (${p.x}, ${p.y}) is outside the int16 range`);
		}
	}

	return points;
}
