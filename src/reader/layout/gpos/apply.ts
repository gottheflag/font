/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { applyContext } from "../common/context.js";
import { resolveExtension } from "../common/extension.js";
import type { Lookup } from "../common/types.js";
import type { LayoutContext } from "../types.js";
import { applyCursive } from "./cursive.js";
import { applyMark } from "./marks.js";
import { applyPair } from "./pair.js";
import { applySingle } from "./single.js";

const EXTENSION = 9;

/**
 * Apply one GPOS subtable at `at`. Returns the position to continue from, or -1
 * when it didn't apply.
 */
export function applyPositioningSubtable(
	context: LayoutContext,
	lookup: Lookup,
	offset: number,
	at: number,
	mask: number
): number {
	const [ type, subtable ] = resolveExtension(
		context.view,
		lookup.type,
		offset,
		EXTENSION
	);

	switch (type) {
		case 1:
			return applySingle(context, subtable, at) ? at + 1 : -1;
		case 2:
			return applyPair(context, subtable, at, lookup);
		case 3:
			return applyCursive(context, subtable, at, lookup) ? at + 1 : -1;
		case 4:
		case 5:
		case 6:
			return applyMark(context, type, subtable, at, lookup) ? at + 1 : -1;
		case 7:
		case 8:
			return applyContext(
				context,
				subtable,
				at,
				lookup,
				mask,
				type === 8
			);
		default:
			return -1;
	}
}
