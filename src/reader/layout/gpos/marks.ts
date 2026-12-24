/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { coverageIndex } from "../common/coverage.js";
import {
	IGNORE_BASE_GLYPHS,
	IGNORE_LIGATURES,
	IGNORE_MARKS,
	MARK
} from "../common/flags.js";
import type { Lookup } from "../common/types.js";
import { readAnchor } from "../common/anchor.js";
import { step } from "../skip.js";
import { Attach } from "../types.js";
import type { LayoutContext } from "../types.js";

/**
 * Attach the mark at `at` to the glyph at `parent` using the mark's record in a
 * MarkArray and the parent's anchor at `anchor` (an offset, 0 = none).
 */
function attach(
	context: LayoutContext,
	at: number,
	parent: number,
	markArray: number,
	markIndex: number,
	anchor: number
): boolean {
	const { view, buffer } = context;

	if (anchor === 0 || markIndex >= view.getUint16(markArray)) {
		return false;
	}

	const record = markArray + 2 + markIndex * 4;

	const [ markX, markY ] = readAnchor(
		context,
		markArray + view.getUint16(record + 2)
	);

	const [ baseX, baseY ] = readAnchor(context, anchor);
	const mark = buffer[ at ];

	mark.xOffset = baseX - markX;
	mark.yOffset = baseY - markY;
	mark.attach = Attach.Mark;
	mark.parent = parent;

	return true;
}

/** Class of the mark at `at` in its MarkArray. */
function markClass(
	view: DataView,
	markArray: number,
	markIndex: number
): number {
	return view.getUint16(markArray + 2 + markIndex * 4);
}

/**
 * Apply a mark-to-base (GPOS 4), mark-to-ligature (GPOS 5) or mark-to-mark
 * (GPOS 6) subtable to the mark at `at`.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/gpos#lookup-type-4-mark-to-base-attachment-positioning-subtable
 * | Mark attachment}
 */
export function applyMark(
	context: LayoutContext,
	type: number,
	subtable: number,
	at: number,
	lookup: Lookup
): boolean {
	const { view, buffer } = context;
	const u16 = (offset: number) => view.getUint16(offset);

	const markIndex = coverageIndex(
		view,
		subtable + u16(subtable + 2),
		buffer[ at ].glyph
	);

	if (markIndex < 0) {
		return false;
	}

	const classCount = u16(subtable + 6);
	const markArray = subtable + u16(subtable + 8);
	const parentArray = subtable + u16(subtable + 10);
	const mark = buffer[ at ];
	let parent: number;

	if (type === 6) {
		// The previous mark, with the lookup's own filtering.
		parent = step(
			context,
			at,
			-1,
			lookup.flag & ~(IGNORE_BASE_GLYPHS | IGNORE_LIGATURES | IGNORE_MARKS),
			lookup.markSet
		);

		if (parent < 0 || (buffer[ parent ].props & 0xFF) !== MARK) {
			return false;
		}

		const other = buffer[ parent ];

		const sameBase = mark.ligId === other.ligId
			? mark.ligId === 0 || mark.ligComp === other.ligComp
			: (mark.ligId > 0 && mark.ligComp === 0)
				|| (other.ligId > 0 && other.ligComp === 0);

		if (!sameBase) {
			return false;
		}
	} else {
		// The previous base or ligature, skipping marks.
		parent = step(context, at, -1, IGNORE_MARKS, -1);

		if (parent < 0) {
			return false;
		}
	}

	const parentIndex = coverageIndex(
		view,
		subtable + u16(subtable + 4),
		buffer[ parent ].glyph
	);

	if (parentIndex < 0 || parentIndex >= u16(parentArray)) {
		return false;
	}

	const klass = markClass(view, markArray, markIndex);

	if (klass >= classCount) {
		return false;
	}

	if (type !== 5) {
		const field = u16(parentArray
			+ 2
			+ (parentIndex * classCount + klass) * 2);

		return attach(
			context,
			at,
			parent,
			markArray,
			markIndex,
			field ? parentArray + field : 0
		);
	}

	// Mark to ligature: pick the component the mark belongs to.
	const ligature = parentArray + u16(parentArray + 2 + parentIndex * 2);
	const components = u16(ligature);

	if (components === 0) {
		return false;
	}

	const base = buffer[ parent ];

	const component = base.ligId && base.ligId === mark.ligId && mark.ligComp > 0
		? Math.min(components, mark.ligComp) - 1
		: components - 1;

	const field = u16(ligature + 2 + (component * classCount + klass) * 2);

	return attach(
		context,
		at,
		parent,
		markArray,
		markIndex,
		field ? ligature + field : 0
	);
}
