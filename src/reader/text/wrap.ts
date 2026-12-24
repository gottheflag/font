/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Measure } from "./types.js";

/**
 * Choose line breaks greedily: each line takes as much as fits in `width`.
 * Widths are first estimated from the paragraph shaped as a whole, then each
 * chosen line is shaped on its own and moved back one break if its real width
 * (kerning and joining at the new edges) doesn't fit.
 *
 * @param count - Number of characters (code points) in the paragraph.
 * @param opportunities - Indices a line may start at.
 * @param clusters - Indices where clusters start, for breaking words that
 * don't fit on a line by themselves (like CSS `overflow-wrap: anywhere`).
 * @returns `[ start, end )` of each line.
 */
export function wrapLines(
	count: number,
	opportunities: ReadonlySet<number>,
	clusters: readonly number[],
	estimate: Measure,
	measure: Measure,
	width: number
): [ number, number ][] {
	const tolerance = Math.max(1e-6, width * 1e-9);

	const breaks = [
		...opportunities
	].filter(i => i > 0 && i < count).sort((a, b) => a - b);

	const lines: [ number, number ][] = [];
	let start = 0;

	while (start < count) {
		const candidates = [ ...breaks.filter(i => i > start), count ];

		let fitting = candidates.filter(end => estimate(
			start,
			end
		) <= width + tolerance);

		// Estimated widths grow with the end, so the fitting ends come first.
		fitting = fitting.filter((end, i) => end === candidates[ i ]);

		let end = fitting.length > 0 ? fitting[ fitting.length - 1 ] : -1;

		if (end < 0) {
			// The first word is too long: break it between clusters.
			const limit = candidates[ 0 ];
			const inside = clusters.filter(i => i > start && i <= limit);

			end = inside.find(i => estimate(start, i) > width + tolerance)
				?? limit;

			const previous = inside.filter(i => i < end).pop();

			end = previous ?? end;
		}

		while (measure(start, end) > width + tolerance) {
			const previous = breaks.filter(i => i > start && i < end).pop();

			if (previous === undefined) {
				break;
			}

			end = previous;
		}

		lines.push([ start, end ]);
		start = end;
	}

	return lines;
}
