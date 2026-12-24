/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Vector } from "@gottheflag/etch";
import type { QuadSegment } from "./types.js";

const ERROR_FACTOR = Math.sqrt(3) / 36;
const MAX_DEPTH = 16;

/**
 * Approximate a cubic Bézier with quadratic segments within `tolerance`.
 *
 * Each piece uses the mid-point approximation `q = (3(p1 + p2) - (p0 + p3)) /
 * 4`, whose maximum deviation from the cubic is bounded by `√3/36 · |p3 - 3p2 +
 * 3p1 - p0|`. Pieces are split at `t = 0.5` until the bound is within tolerance
 * (each split shrinks the bound by 8×).
 *
 * @internal
 */
export function cubicToQuadratics(
	p0: Vector,
	p1: Vector,
	p2: Vector,
	p3: Vector,
	tolerance: number
): QuadSegment[] {
	const out: QuadSegment[] = [];

	const recurse = (
		a: Vector,
		b: Vector,
		c: Vector,
		d: Vector,
		depth: number
	): void => {
		const dx = d.x - 3 * c.x + 3 * b.x - a.x;
		const dy = d.y - 3 * c.y + 3 * b.y - a.y;
		const error = ERROR_FACTOR * Math.hypot(dx, dy);

		if (error <= tolerance || depth >= MAX_DEPTH) {
			out.push({
				control: {
					x: (3 * (b.x + c.x) - (a.x + d.x)) / 4,
					y: (3 * (b.y + c.y) - (a.y + d.y)) / 4
				},
				end: d
			});

			return;
		}

		// de Casteljau split at t = 0.5
		const ab = mid(a, b);
		const bc = mid(b, c);
		const cd = mid(c, d);
		const abc = mid(ab, bc);
		const bcd = mid(bc, cd);
		const m = mid(abc, bcd);

		recurse(a, ab, abc, m, depth + 1);
		recurse(m, bcd, cd, d, depth + 1);
	};

	recurse(p0, p1, p2, p3, 0);

	return out;
}

function mid(a: Vector, b: Vector): Vector {
	return {
		x: (a.x + b.x) / 2,
		y: (a.y + b.y) / 2
	};
}
