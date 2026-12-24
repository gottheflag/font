/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { FillRule } from "../svg/types.js";
import { flatten, signedArea, bounds, overlaps, contains } from "./polygon.js";
import type { QuadContour } from "./types.js";

/** Reverse a closed contour while keeping its first point. */
function reverse(contour: QuadContour): void {
	const rest = contour.splice(1).reverse();

	contour.push(...rest);
}

/**
 * Orient one element's contours for a shared non-zero fill.
 * - `nonzero`: flip the whole element if its largest contour is
 *   counter-clockwise
 *   (relative orientations, and therefore the element's own fill, are
 * preserved).
 * - `evenodd`: orient by nesting depth (even = filled/clockwise, odd =
 *   hole/counter-clockwise).
 */
export function orient(contours: QuadContour[], rule: FillRule): void {
	if (contours.length === 0) {
		return;
	}

	const polys = contours.map(flatten);
	const areas = polys.map(signedArea);

	if (rule === "nonzero") {
		let largest = 0;

		for (let i = 1; i < areas.length; i++) {
			if (Math.abs(areas[ i ]) > Math.abs(areas[ largest ])) {
				largest = i;
			}
		}

		if (areas[ largest ] > 0) {
			contours.forEach(reverse);

			for (let i = 0; i < areas.length; i++) {
				areas[ i ] = -areas[ i ];
			}
		}

		// A contour that touches no other contour fills the same either way:
		// make it clockwise.
		const boxes = polys.map(bounds);

		for (let i = 0; i < contours.length; i++) {
			if (areas[ i ] > 0
				&& boxes.every((box, j) => j === i
					|| !overlaps(box, boxes[ i ]))) {
				reverse(contours[ i ]);
			}
		}

		return;
	}

	for (let i = 0; i < contours.length; i++) {
		const probe = polys[ i ][ 0 ];
		let depth = 0;

		for (let j = 0; j < contours.length; j++) {
			if (j !== i
				&& Math.abs(areas[ j ]) > Math.abs(areas[ i ])
				&& contains(polys[ j ], probe)) {
				depth++;
			}
		}

		const shouldBeClockwise = depth % 2 === 0;

		if ((areas[ i ] < 0) !== shouldBeClockwise) {
			reverse(contours[ i ]);
		}
	}
}
