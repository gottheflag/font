/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { LayoutContext } from "./types.js";

/**
 * Index of the next (or previous) glyph a lookup with `flag` sees, starting
 * after `from`; -1 when there is none.
 *
 * @param mask - Feature mask the glyph must carry, or -1 for any (context
 * glyphs, as in HarfBuzz).
 */
export function step(
	context: LayoutContext,
	from: number,
	direction: 1 | -1,
	flag: number,
	markSet: number,
	mask = -1
): number {
	const { buffer } = context;

	for (let i = from + direction; i >= 0
		&& i < buffer.length; i += direction) {
		const info = buffer[ i ];

		if (!context.accepts(info, flag, markSet)) {
			continue;
		}

		return mask === -1 || (info.mask & mask) !== 0 ? i : -1;
	}

	return -1;
}
