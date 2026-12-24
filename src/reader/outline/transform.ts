/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Segment } from "@gottheflag/etch";

/**
 * Scale and move absolute segments: each point becomes `(x · scale + dx, y ·
 * scaleY + dy)`. A negative `scaleY` flips the y axis.
 */
export function transformSegments(
	segments: readonly Segment[],
	scale: number,
	scaleY: number,
	dx: number,
	dy: number
): Segment[] {
	return segments.map(({ command, values }) => ({
		command,
		values: values.map((v, i) => (i % 2 === 0
			? v * scale + dx
			: v * scaleY + dy))
	}));
}
