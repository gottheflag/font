/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { FontOptions, ResolvedFontOptions } from "../options.js";
import { PRIVATE_USE_AREA } from "./codepoints.js";

/**
 * Apply defaults and validate {@link FontOptions}.
 *
 * @throws {RangeError} On out-of-range or inconsistent values.
 */
export function resolveOptions(options: FontOptions): ResolvedFontOptions {
	const height = options.height;

	if (!Number.isInteger(height) || height < 16 || height > 16384) {
		throw new RangeError(`height (unitsPerEm) must be an integer in [16, 16384], got ${height}`);
	}

	let { ascent, descent } = options;

	if (ascent == null && descent == null) {
		ascent = Math.round(height * 0.8);
	}

	if (ascent == null) {
		ascent = height - descent!;
	}

	if (descent == null) {
		descent = height - ascent;
	}

	if (!Number.isInteger(ascent)
		|| !Number.isInteger(descent)
		|| ascent < 0
		|| descent < 0) {
		throw new RangeError(`ascent and descent must be non-negative integers, got ${ascent} / ${descent}`);
	}

	if (ascent + descent !== height) {
		throw new RangeError(`ascent + descent must equal height (${ascent} + ${descent} != ${height})`);
	}

	const codepoints = options.codepoints ?? PRIVATE_USE_AREA;
	const { start, end } = codepoints;

	if (!Number.isInteger(start)
		|| !Number.isInteger(end)
		|| start < 0
		|| end > 0x10FFFF
		|| start > end) {
		throw new RangeError(`Invalid codepoint range ${start}–${end}`);
	}

	const tolerance = options.tolerance ?? 0.5;

	if (!(tolerance > 0) || !Number.isFinite(tolerance)) {
		throw new RangeError(`tolerance must be a positive number, got ${tolerance}`);
	}

	return {
		height,
		codepoints: { start, end },
		ascent,
		descent,
		installable: options.installable ?? true,
		tolerance,
		centerHorizontally: options.centerHorizontally ?? false
	};
}
