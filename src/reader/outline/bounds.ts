/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Segment } from "@gottheflag/etch";
import type { Bounds } from "./types.js";

/** Grow `box` to include `v` on one axis. */
function include(box: number[], axis: 0 | 1, v: number): void {
	box[ axis ] = Math.min(box[ axis ], v);
	box[ axis + 2 ] = Math.max(box[ axis + 2 ], v);
}

/** Include the extremum of a quadratic `p0 p1 p2` on one axis. */
function quadExtremum(
	box: number[],
	axis: 0 | 1,
	p0: number,
	p1: number,
	p2: number
): void {
	const denominator = p0 - 2 * p1 + p2;

	if (denominator === 0) {
		return;
	}

	const t = (p0 - p1) / denominator;

	if (t > 0 && t < 1) {
		include(
			box,
			axis,
			(1 - t) * (1 - t) * p0 + 2 * t * (1 - t) * p1 + t * t * p2
		);
	}
}

/** Include the extrema of a cubic `p0 p1 p2 p3` on one axis. */
function cubicExtrema(
	box: number[],
	axis: 0 | 1,
	p0: number,
	p1: number,
	p2: number,
	p3: number
): void {
	// Derivative / 3: a t² + b t + c.
	const a = -p0 + 3 * p1 - 3 * p2 + p3;
	const b = 2 * (p0 - 2 * p1 + p2);
	const c = p1 - p0;
	const roots: number[] = [];

	if (Math.abs(a) < 1e-12) {
		if (b !== 0) {
			roots.push(-c / b);
		}
	} else {
		const discriminant = b * b - 4 * a * c;

		if (discriminant >= 0) {
			const root = Math.sqrt(discriminant);

			roots.push((-b + root) / (2 * a), (-b - root) / (2 * a));
		}
	}

	for (const t of roots) {
		if (t > 0 && t < 1) {
			const u = 1 - t;

			include(
				box,
				axis,
				u * u * u * p0
					+ 3 * u * u * t * p1
					+ 3 * u * t * t * p2
					+ t * t * t * p3
			);
		}
	}
}

/**
 * Tight bounds of absolute `M` `L` `Q` `C` `Z` segments, or `null` when there
 * are none.
 */
export function boundsOf(segments: readonly Segment[]): Bounds | null {
	const box = [ Infinity, Infinity, -Infinity, -Infinity ];
	let x = 0;
	let y = 0;

	for (const { command, values: v } of segments) {
		if (command === "Q") {
			quadExtremum(box, 0, x, v[ 0 ], v[ 2 ]);
			quadExtremum(box, 1, y, v[ 1 ], v[ 3 ]);
		} else if (command === "C") {
			cubicExtrema(box, 0, x, v[ 0 ], v[ 2 ], v[ 4 ]);
			cubicExtrema(box, 1, y, v[ 1 ], v[ 3 ], v[ 5 ]);
		}

		if (v.length >= 2) {
			x = v[ v.length - 2 ];
			y = v[ v.length - 1 ];
			include(box, 0, x);
			include(box, 1, y);
		}
	}

	if (box[ 0 ] > box[ 2 ]) {
		return null;
	}

	return {
		xMin: box[ 0 ],
		yMin: box[ 1 ],
		xMax: box[ 2 ],
		yMax: box[ 3 ]
	};
}
