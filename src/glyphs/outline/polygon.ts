/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Vector } from "@gottheflag/etch";
import type { QuadContour, Box } from "./types.js";

/**
 * Flatten a quadratic contour into a polygon (for area and containment tests).
 */
export function flatten(contour: QuadContour): Vector[] {
	const poly: Vector[] = [];
	const n = contour.length;

	for (let i = 0; i < n; i++) {
		const p = contour[ i ];

		if (p.onCurve) {
			poly.push(p);
			continue;
		}

		const prev = contour[ (i - 1 + n) % n ];
		const next = contour[ (i + 1) % n ];

		// Implied on-curve points between consecutive off-curve points.
		const a = prev.onCurve
			? prev
			: { x: (prev.x + p.x) / 2, y: (prev.y + p.y) / 2 };
		const b = next.onCurve
			? next
			: { x: (next.x + p.x) / 2, y: (next.y + p.y) / 2 };

		for (const t of [ 0.25, 0.5, 0.75 ]) {
			const mt = 1 - t;

			poly.push({
				x: mt * mt * a.x + 2 * mt * t * p.x + t * t * b.x,
				y: mt * mt * a.y + 2 * mt * t * p.y + t * t * b.y
			});
		}

		if (!next.onCurve) {
			poly.push(b);
		}
	}

	return poly;
}

/** Shoelace area; positive = counter-clockwise in a Y-up system. */
export function signedArea(poly: Vector[]): number {
	let area = 0;

	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		area += (poly[ j ].x * poly[ i ].y) - (poly[ i ].x * poly[ j ].y);
	}

	return area / 2;
}

export function contains(poly: Vector[], p: Vector): boolean {
	let inside = false;

	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const a = poly[ i ];
		const b = poly[ j ];

		if ((a.y > p.y) !== (b.y > p.y)
			&& p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
			inside = !inside;
		}
	}

	return inside;
}

export function bounds(poly: Vector[]): Box {
	const box: Box = [ Infinity, Infinity, -Infinity, -Infinity ];

	for (const p of poly) {
		box[ 0 ] = Math.min(box[ 0 ], p.x);
		box[ 1 ] = Math.min(box[ 1 ], p.y);
		box[ 2 ] = Math.max(box[ 2 ], p.x);
		box[ 3 ] = Math.max(box[ 3 ], p.y);
	}

	return box;
}

export function overlaps(a: Box, b: Box): boolean {
	return a[ 0 ] <= b[ 2 ]
		&& b[ 0 ] <= a[ 2 ]
		&& a[ 1 ] <= b[ 3 ]
		&& b[ 1 ] <= a[ 3 ];
}
