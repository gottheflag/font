/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { coverageIndex } from "../common/coverage.js";
import { RIGHT_TO_LEFT } from "../common/flags.js";
import type { Lookup } from "../common/types.js";
import { readAnchor } from "../common/anchor.js";
import { step } from "../skip.js";
import { Attach } from "../types.js";
import type { GlyphInfo, LayoutContext } from "../types.js";

/** Entry (0) or exit (1) anchor offset of a glyph, 0 when none. */
function anchorOf(
	view: DataView,
	subtable: number,
	glyph: number,
	which: 0 | 1
): number {
	const index = coverageIndex(
		view,
		subtable + view.getUint16(subtable + 2),
		glyph
	);

	if (index < 0 || index >= view.getUint16(subtable + 4)) {
		return 0;
	}

	const offset = view.getUint16(subtable + 6 + index * 4 + which * 2);

	return offset ? subtable + offset : 0;
}

/**
 * Reverse the cursive chain through `child` so it can attach to a new parent
 * without loops (HarfBuzz's `reverse_cursive_minor_offset`).
 */
function reverseChain(
	buffer: GlyphInfo[],
	child: number,
	newParent: number
): void {
	const info = buffer[ child ];
	const parent = info.parent;

	if (info.attach !== Attach.Cursive || parent < 0) {
		return;
	}

	info.attach = Attach.None;
	info.parent = -1;

	if (parent === newParent) {
		return;
	}

	reverseChain(buffer, parent, newParent);

	const old = buffer[ parent ];

	old.attach = Attach.Cursive;
	old.parent = child;
	old.yOffset = -info.yOffset;
}

/**
 * Apply a cursive attachment subtable (GPOS 3): join the glyph at `at` to the
 * previous one, exit anchor to entry anchor.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/gpos#lookup-type-3-cursive-attachment-positioning-subtable
 * | Cursive attachment}
 */
export function applyCursive(
	context: LayoutContext,
	subtable: number,
	at: number,
	lookup: Lookup
): boolean {
	const { view, buffer } = context;
	const entry = anchorOf(view, subtable, buffer[ at ].glyph, 0);

	if (!entry) {
		return false;
	}

	const previous = step(context, at, -1, lookup.flag, lookup.markSet);

	if (previous < 0) {
		return false;
	}

	const exit = anchorOf(view, subtable, buffer[ previous ].glyph, 1);

	if (!exit) {
		return false;
	}

	const [ exitX, exitY ] = readAnchor(context, exit);
	const [ entryX, entryY ] = readAnchor(context, entry);
	const i = buffer[ previous ];
	const j = buffer[ at ];

	if (!context.rtl) {
		i.xAdvance = Math.round(exitX) + i.xOffset;

		const d = Math.round(entryX) + j.xOffset;

		j.xAdvance -= d;
		j.xOffset -= d;
	} else {
		const d = Math.round(exitX) + i.xOffset;

		i.xAdvance -= d;
		i.xOffset -= d;
		j.xAdvance = Math.round(entryX) + j.xOffset;
	}

	let child = previous;
	let parent = at;
	let yOffset = entryY - exitY;

	if (!(lookup.flag & RIGHT_TO_LEFT)) {
		child = at;
		parent = previous;
		yOffset = -yOffset;
	}

	reverseChain(buffer, child, parent);

	const childInfo = buffer[ child ];

	childInfo.attach = Attach.Cursive;
	childInfo.parent = parent;
	childInfo.yOffset = yOffset;

	const parentInfo = buffer[ parent ];

	if (parentInfo.parent === child) {
		parentInfo.attach = Attach.None;
		parentInfo.parent = -1;
		parentInfo.yOffset = 0;
	}

	return true;
}
