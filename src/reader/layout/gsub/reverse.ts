/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { coverageIndex } from "../common/coverage.js";
import type { Lookup } from "../common/types.js";
import { step } from "../skip.js";
import type { LayoutContext } from "../types.js";

/**
 * Apply a reverse chaining contextual single substitution subtable (GSUB 8) at
 * `at`. Returns whether it substituted.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/gsub#lookuptype-8-reverse-chaining-contextual-single-substitution-subtable
 * | Reverse chaining contextual single substitution}
 */
export function applyReverse(
	context: LayoutContext,
	subtable: number,
	at: number,
	lookup: Lookup
): boolean {
	const { view, buffer } = context;
	const u16 = (offset: number) => view.getUint16(offset);

	const index = coverageIndex(
		view,
		subtable + u16(subtable + 2),
		buffer[ at ].glyph
	);

	if (index < 0) {
		return false;
	}

	const backtrack = u16(subtable + 4);
	const lookaheadAt = subtable + 6 + backtrack * 2;
	const lookahead = u16(lookaheadAt);
	const substitutesAt = lookaheadAt + 2 + lookahead * 2;
	let current = at;

	for (let i = 0; i < backtrack; i++) {
		current = step(context, current, -1, lookup.flag, lookup.markSet);

		if (current < 0
			|| coverageIndex(
				view,
				subtable + u16(subtable + 6 + i * 2),
				buffer[ current ].glyph
			) < 0) {
			return false;
		}
	}

	current = at;

	for (let i = 0; i < lookahead; i++) {
		current = step(context, current, 1, lookup.flag, lookup.markSet);

		if (current < 0
			|| coverageIndex(
				view,
				subtable + u16(lookaheadAt + 2 + i * 2),
				buffer[ current ].glyph
			) < 0) {
			return false;
		}
	}

	if (index >= u16(substitutesAt)) {
		return false;
	}

	buffer[ at ].glyph = u16(substitutesAt + 2 + index * 2);
	buffer[ at ].props = context.props(buffer[ at ].glyph, buffer[ at ].props);

	return true;
}
