/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { applyContext } from "../common/context.js";
import { resolveExtension } from "../common/extension.js";
import type { Lookup } from "../common/types.js";
import type { LayoutContext } from "../types.js";
import { applyLigature } from "./ligature.js";
import { glyphSequence } from "./multiple.js";
import { applyReverse } from "./reverse.js";
import { singleSubstitute } from "./single.js";

const EXTENSION = 7;
const REVERSE = 8;

/** Replace the glyph at `at` keeping everything else. */
function replace(context: LayoutContext, at: number, glyph: number): void {
	const info = context.buffer[ at ];

	info.glyph = glyph;
	info.props = context.props(glyph, info.props);
}

/**
 * Apply one GSUB subtable at `at`. Returns the position to continue from, or -1
 * when it didn't apply.
 *
 * @param value - Feature value: which alternate an alternate substitution
 * picks (1 = the first).
 */
export function applySubstitutionSubtable(
	context: LayoutContext,
	lookup: Lookup,
	offset: number,
	at: number,
	mask: number,
	value: number
): number {
	const [ type, subtable ] = resolveExtension(
		context.view,
		lookup.type,
		offset,
		EXTENSION
	);

	const { buffer } = context;

	switch (type) {
		case 1: {
			const glyph = singleSubstitute(
				context,
				subtable,
				buffer[ at ].glyph
			);

			if (glyph < 0) {
				return -1;
			}

			replace(context, at, glyph);

			return at + 1;
		}
		case 2: {
			const glyphs = glyphSequence(context, subtable, buffer[ at ].glyph);

			if (!glyphs) {
				return -1;
			}

			const source = buffer[ at ];

			const infos = glyphs.map((glyph, i) => ({
				...source,
				glyph,
				props: context.props(glyph, source.props),
				ligId: 0,
				ligComp: glyphs.length > 1 ? i + 1 : source.ligComp
			}));

			buffer.splice(at, 1, ...infos);

			return at + infos.length;
		}
		case 3: {
			const alternates = glyphSequence(
				context,
				subtable,
				buffer[ at ].glyph
			);

			if (!alternates || value < 1 || value > alternates.length) {
				return -1;
			}

			replace(context, at, alternates[ value - 1 ]);

			return at + 1;
		}
		case 4:
			return applyLigature(context, subtable, at, lookup, mask);
		case 5:
		case 6:
			return applyContext(
				context,
				subtable,
				at,
				lookup,
				mask,
				type === 6
			);
		case REVERSE:
			return applyReverse(context, subtable, at, lookup) ? at + 1 : -1;
		default:
			return -1;
	}
}

/** Whether a lookup is (or wraps) a reverse chaining substitution. */
export function isReverse(context: LayoutContext, lookup: Lookup): boolean {
	if (lookup.type === REVERSE) {
		return true;
	}

	return lookup.type === EXTENSION
		&& lookup.subtables.length > 0
		&& context.view.getUint16(lookup.subtables[ 0 ] + 2) === REVERSE;
}
