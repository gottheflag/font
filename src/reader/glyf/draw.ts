/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { OutlineBuilder } from "../outline/builder.js";
import type { Points } from "./types.js";

/** Draw one contour, points `[ first, last ]`. */
function drawContour(
	points: Points,
	first: number,
	last: number,
	dx: number,
	pen: OutlineBuilder
): void {
	const count = last - first + 1;
	const at = (i: number) => first + ((i % count) + count) % count;
	const x = (i: number) => points.x[ at(i) ] + dx;
	const y = (i: number) => points.y[ at(i) ];
	const on = (i: number) => points.on[ at(i) ];
	let start = -1;

	for (let i = 0; i < count; i++) {
		if (on(i)) {
			start = i;
			break;
		}
	}

	if (start < 0) {
		// All off-curve: start between the last and the first point.
		pen.moveTo((x(count - 1) + x(0)) / 2, (y(count - 1) + y(0)) / 2);

		for (let i = 0; i < count; i++) {
			pen.quadTo(
				x(i),
				y(i),
				(x(i) + x(i + 1)) / 2,
				(y(i) + y(i + 1)) / 2
			);
		}

		pen.close();

		return;
	}

	pen.moveTo(x(start), y(start));

	for (let i = 1; i <= count; i++) {
		const point = start + i;

		if (on(point)) {
			// The closing line back to the start is implied by `Z`.
			if (i < count) {
				pen.lineTo(x(point), y(point));
			}

			continue;
		}

		if (on(point + 1)) {
			pen.quadTo(x(point), y(point), x(point + 1), y(point + 1));
			i++;
		} else {
			pen.quadTo(
				x(point),
				y(point),
				(x(point) + x(point + 1)) / 2,
				(y(point) + y(point + 1)) / 2
			);
		}
	}

	pen.close();
}

/**
 * Draw TrueType points as quadratic contours.
 *
 * @remarks
 * Each contour starts at its first on-curve point; two off-curve points in a
 * row imply an on-curve point halfway between them. `dx` shifts the outline
 * horizontally.
 */
export function drawPoints(
	points: Points,
	dx: number,
	pen: OutlineBuilder
): void {
	let first = 0;

	for (const last of points.ends) {
		if (last >= first && last < points.x.length) {
			drawContour(points, first, last, dx, pen);
		}

		first = last + 1;
	}
}
