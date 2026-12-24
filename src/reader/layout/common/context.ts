/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { step } from "../skip.js";
import type { LayoutContext } from "../types.js";
import { glyphClass } from "./class-def.js";
import { coverageIndex } from "./coverage.js";
import type { Lookup, Matcher, Rule } from "./types.js";

/**
 * Apply sequence lookup records at the matched positions, keeping the positions
 * right as nested lookups add or remove glyphs (as HarfBuzz does).
 */
function applyRecords(
	context: LayoutContext,
	positions: number[],
	records: number,
	count: number
): void {
	const { view, buffer } = context;
	let length = positions.length;

	for (let r = 0; r < count; r++) {
		const index = view.getUint16(records + r * 4);

		if (index >= length) {
			continue;
		}

		const before = buffer.length;

		if (!context.applyNested(
			view.getUint16(records + r * 4 + 2),
			positions[ index ]
		)) {
			continue;
		}

		let delta = buffer.length - before;

		if (delta === 0) {
			continue;
		}

		let next = index + 1;

		if (delta < 0) {
			delta = Math.max(delta, next - length);
			next -= delta;
		}

		const tail = positions.slice(next, length);

		positions.length = Math.max(0, next + delta);
		positions.push(...tail);
		next += delta;
		length += delta;

		for (let j = index + 1; j < next; j++) {
			positions[ j ] = positions[ j - 1 ] + 1;
		}

		for (; next < length; next++) {
			positions[ next ] += delta;
		}

		positions.length = length;
	}
}

/** Match and apply a rule at `at`; the position after it, or -1. */
function applyRule(
	context: LayoutContext,
	at: number,
	rule: Rule,
	lookup: Lookup,
	mask: number
): number {
	const positions = [ at ];
	let current = at;

	for (let i = 1; i < rule.input; i++) {
		current = step(context, current, 1, lookup.flag, lookup.markSet, mask);

		if (current < 0
			|| !rule.matchInput(context.buffer[ current ].glyph, i)) {
			return -1;
		}

		positions.push(current);
	}

	const end = current;

	current = at;

	for (let i = 0; i < rule.backtrack; i++) {
		current = step(context, current, -1, lookup.flag, lookup.markSet);

		if (current < 0
			|| !rule.matchBacktrack(context.buffer[ current ].glyph, i)) {
			return -1;
		}
	}

	current = end;

	for (let i = 0; i < rule.lookahead; i++) {
		current = step(context, current, 1, lookup.flag, lookup.markSet);

		if (current < 0
			|| !rule.matchLookahead(context.buffer[ current ].glyph, i)) {
			return -1;
		}
	}

	const before = context.buffer.length;

	applyRecords(context, positions, rule.records, rule.recordCount);

	return end + 1 + context.buffer.length - before;
}

/**
 * Read a format 1 or 2 rule at `offset`; `match` compares a sequence value with
 * a glyph (glyph id or class), per part.
 */
function readRule(
	view: DataView,
	offset: number,
	chained: boolean,
	match: [ (
		value: number,
		glyph: number
	) => boolean, (
		value: number,
		glyph: number
	) => boolean, (value: number, glyph: number) => boolean ]
): Rule {
	let at = offset;
	let backtrack = 0;
	let backtrackAt = 0;

	if (chained) {
		backtrack = view.getUint16(at);
		backtrackAt = at + 2;
		at += 2 + backtrack * 2;
	}

	const input = view.getUint16(at);
	const inputAt = at + 2;
	let lookahead = 0;
	let lookaheadAt = 0;

	if (!chained) {
		const recordCount = view.getUint16(at + 2);

		return {
			backtrack: 0,
			matchBacktrack: () => false,
			input,
			matchInput: (g, i) => match[ 1 ](
				view.getUint16(at + 4 + (i - 1) * 2),
				g
			),
			lookahead: 0,
			matchLookahead: () => false,
			records: at + 4 + Math.max(0, input - 1) * 2,
			recordCount
		};
	}

	at = inputAt + Math.max(0, input - 1) * 2;
	lookahead = view.getUint16(at);
	lookaheadAt = at + 2;
	at += 2 + lookahead * 2;

	return {
		backtrack,
		matchBacktrack: (g, i) => match[ 0 ](
			view.getUint16(backtrackAt + i * 2),
			g
		),
		input,
		matchInput: (g, i) => match[ 1 ](
			view.getUint16(inputAt + (i - 1) * 2),
			g
		),
		lookahead,
		matchLookahead: (g, i) => match[ 2 ](
			view.getUint16(lookaheadAt + i * 2),
			g
		),
		records: at + 2,
		recordCount: view.getUint16(at)
	};
}

/**
 * Apply a contextual (GSUB 5, GPOS 7) or chained contextual (GSUB 6, GPOS 8)
 * subtable at `at`. Returns the position after the match, or -1.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/chapter2#sequence-context-format-1-simple-glyph-contexts
 * | Sequence context formats}
 */
export function applyContext(
	context: LayoutContext,
	subtable: number,
	at: number,
	lookup: Lookup,
	mask: number,
	chained: boolean
): number {
	const { view, buffer } = context;
	const u16 = (offset: number) => view.getUint16(offset);
	const format = u16(subtable);
	const glyph = buffer[ at ].glyph;

	if (format === 1 || format === 2) {
		if (coverageIndex(view, subtable + u16(subtable + 2), glyph) < 0) {
			return -1;
		}

		let classDefs = [ 0, 0, 0 ];
		let sets = subtable + 4;
		let setIndex = coverageIndex(view, subtable + u16(subtable + 2), glyph);

		if (format === 2) {
			if (chained) {
				classDefs = [ 2, 4, 6 ].map(f => (u16(subtable + 2 + f)
					? subtable + u16(subtable + 2 + f)
					: 0));
				sets = subtable + 10;
			} else {
				classDefs = [ 0, subtable + u16(subtable + 4), 0 ];
				sets = subtable + 6;
			}

			setIndex = glyphClass(view, classDefs[ 1 ], glyph);
		}

		if (setIndex >= u16(sets) || u16(sets + 2 + setIndex * 2) === 0) {
			return -1;
		}

		const set = subtable + u16(sets + 2 + setIndex * 2);
		const byGlyph = (value: number, g: number) => value === g;

		const byClass = (part: number) => (value: number, g: number) => value === glyphClass(
			view,
			classDefs[ part ],
			g
		);

		const match: [ typeof byGlyph, typeof byGlyph, typeof byGlyph ] = format === 1
			? [ byGlyph, byGlyph, byGlyph ]
			: [ byClass(0), byClass(1), byClass(2) ];

		for (let r = 0; r < u16(set); r++) {
			const rule = readRule(
				view,
				set + u16(set + 2 + r * 2),
				chained,
				match
			);

			const next = applyRule(context, at, rule, lookup, mask);

			if (next >= 0) {
				return next;
			}
		}

		return -1;
	}

	if (format !== 3) {
		return -1;
	}

	const covered = (list: number, offset = 0): Matcher => (g, i) => coverageIndex(
		view,
		subtable + u16(list + (i + offset) * 2),
		g
	) >= 0;

	let rule: Rule;

	if (chained) {
		const backtrack = u16(subtable + 2);
		const inputAt = subtable + 4 + backtrack * 2;
		const input = u16(inputAt);
		const lookaheadAt = inputAt + 2 + input * 2;
		const lookahead = u16(lookaheadAt);
		const recordsAt = lookaheadAt + 2 + lookahead * 2;

		rule = {
			backtrack,
			matchBacktrack: covered(subtable + 4),
			input,
			matchInput: covered(inputAt + 2),
			lookahead,
			matchLookahead: covered(lookaheadAt + 2),
			records: recordsAt + 2,
			recordCount: u16(recordsAt)
		};
	} else {
		const input = u16(subtable + 2);

		rule = {
			backtrack: 0,
			matchBacktrack: () => false,
			input,
			matchInput: covered(subtable + 6),
			lookahead: 0,
			matchLookahead: () => false,
			records: subtable + 6 + input * 2,
			recordCount: u16(subtable + 4)
		};
	}

	if (rule.input === 0 || !rule.matchInput(glyph, 0)) {
		return -1;
	}

	return applyRule(context, at, rule, lookup, mask);
}
