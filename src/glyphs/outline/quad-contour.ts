/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Contour } from "@gottheflag/etch";
import type { Vector } from "@gottheflag/etch";
import { cubicToQuadratics } from "./quadratics.js";
import type { QuadContour } from "./types.js";

/**
 * Convert an etch contour (on/off-curve points, cubic or quadratic) into a
 * quadratic contour.
 */
export function toQuadContour(
	contour: Contour,
	toFont: (p: Vector) => Vector,
	tolerance: number
): QuadContour {
	const src = contour.points;
	const out: QuadContour = [];

	if (src.length === 0) {
		return out;
	}

	// etch contours start on-curve (at the move-to point).
	let start = src.findIndex(p => p.onCurve);

	if (start < 0) {
		start = 0;
	}

	const pts = src.map(p => ({ ...toFont(p), onCurve: p.onCurve }));
	let current = pts[ start ];

	out.push({ x: current.x, y: current.y, onCurve: true });

	let i = start + 1;

	while (i < pts.length) {
		const p = pts[ i ];
		const next = pts[ i + 1 ];
		const next2 = pts[ i + 2 ];

		if (p.onCurve) {
			out.push(p);
			current = p;
			i += 1;
		} else if (next?.onCurve) {
			out.push(p, next);
			current = next;
			i += 2;
		} else if (next && next2?.onCurve) {
			for (const segment of cubicToQuadratics(
				current,
				p,
				next,
				next2,
				tolerance
			)) {
				out.push(
					{ ...segment.control, onCurve: false },
					{ ...segment.end, onCurve: true }
				);
			}

			current = next2;
			i += 3;
		} else {
			// Unterminated control points: keep them, TrueType closes the
			// contour.
			out.push(p);
			i += 1;
		}
	}

	return out;
}
