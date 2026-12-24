/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { coverageIndex } from "../common/coverage.js";
import { applyValue, valueSize } from "../common/value.js";
import type { LayoutContext } from "../types.js";

/**
 * Apply a single adjustment subtable (GPOS 1) at `at`.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/gpos#lookup-type-1-single-adjustment-positioning-subtable
 * | Single adjustment}
 */
export function applySingle(
	context: LayoutContext,
	subtable: number,
	at: number
): boolean {
	const { view, buffer } = context;

	const index = coverageIndex(
		view,
		subtable + view.getUint16(subtable + 2),
		buffer[ at ].glyph
	);

	if (index < 0) {
		return false;
	}

	const format = view.getUint16(subtable + 4);

	if (view.getUint16(subtable) === 1) {
		applyValue(context, subtable, subtable + 6, format, buffer[ at ]);

		return true;
	}

	if (index >= view.getUint16(subtable + 6)) {
		return false;
	}

	applyValue(
		context,
		subtable,
		subtable + 8 + index * valueSize(format),
		format,
		buffer[ at ]
	);

	return true;
}
