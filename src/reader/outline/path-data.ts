/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Segment } from "@gottheflag/etch";

/** Format a number with at most `precision` decimals, no trailing zeros. */
export function formatNumber(value: number, precision: number): string {
	const factor = 10 ** precision;
	const rounded = Math.round(value * factor) / factor;

	return Object.is(rounded, -0) ? "0" : String(rounded);
}

/** Absolute segments as an SVG path `d` attribute. */
export function pathData(
	segments: readonly Segment[],
	precision: number
): string {
	return segments
		.map(({ command, values }) => command + values.map(v => formatNumber(
			v,
			precision
		)).join(" "))
		.join("");
}
