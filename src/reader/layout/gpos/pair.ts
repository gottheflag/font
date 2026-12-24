/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { glyphClass } from "../common/class-def.js";
import { coverageIndex } from "../common/coverage.js";
import type { Lookup } from "../common/types.js";
import { applyValue, valueSize } from "../common/value.js";
import { step } from "../skip.js";
import type { LayoutContext } from "../types.js";

/**
 * Apply a pair adjustment subtable (GPOS 2), the kerning subtable, to the glyph
 * at `at` and the next one the lookup sees. Returns the position to continue
 * from (past the second glyph when it was adjusted too), or -1.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/gpos#lookup-type-2-pair-adjustment-positioning-subtable
 * | Pair adjustment}
 */
export function applyPair(
	context: LayoutContext,
	subtable: number,
	at: number,
	lookup: Lookup
): number {
	const { view, buffer } = context;
	const u16 = (offset: number) => view.getUint16(offset);

	const index = coverageIndex(
		view,
		subtable + u16(subtable + 2),
		buffer[ at ].glyph
	);

	if (index < 0) {
		return -1;
	}

	const second = step(context, at, 1, lookup.flag, lookup.markSet);

	if (second < 0) {
		return -1;
	}

	const format1 = u16(subtable + 4);
	const format2 = u16(subtable + 6);
	const size1 = valueSize(format1);
	const size2 = valueSize(format2);
	const glyph2 = buffer[ second ].glyph;
	let record = -1;
	// Device offsets count from the record's parent: the PairSet in format 1.
	let parent = subtable;

	if (u16(subtable) === 1) {
		if (index >= u16(subtable + 8)) {
			return -1;
		}

		const set = subtable + u16(subtable + 10 + index * 2);

		parent = set;

		const recordSize = 2 + size1 + size2;
		let low = 0;
		let high = u16(set) - 1;

		while (low <= high) {
			const middle = (low + high) >> 1;
			const at2 = set + 2 + middle * recordSize;
			const value = u16(at2);

			if (value < glyph2) {
				low = middle + 1;
			} else if (value > glyph2) {
				high = middle - 1;
			} else {
				record = at2 + 2;
				break;
			}
		}

		if (record < 0) {
			return -1;
		}
	} else if (u16(subtable) === 2) {
		const class1 = glyphClass(
			view,
			subtable + u16(subtable + 8),
			buffer[ at ].glyph
		);

		const class2 = glyphClass(view, subtable + u16(subtable + 10), glyph2);
		const count1 = u16(subtable + 12);
		const count2 = u16(subtable + 14);

		// Class 0 of the second glyph means "not kerned here": let later
		// subtables try, as HarfBuzz does (fonts split kerning that way).
		if (class1 >= count1 || class2 >= count2 || class2 === 0) {
			return -1;
		}

		record = subtable + 16 + (class1 * count2 + class2) * (size1 + size2);
	} else {
		return -1;
	}

	applyValue(context, parent, record, format1, buffer[ at ]);
	applyValue(context, parent, record + size1, format2, buffer[ second ]);

	return format2 ? second + 1 : second;
}
