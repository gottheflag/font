/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { scriptOf } from "../layout/shaper/unicode.js";

/** Spaces a line may break after (not the no-break ones). */
const SPACES = new Set([
	0x0020,
	0x1680,
	0x2000,
	0x2001,
	0x2002,
	0x2003,
	0x2004,
	0x2005,
	0x2006,
	0x2008,
	0x2009,
	0x200A,
	0x205F,
	0x3000,
	0x0009
]);

/** Characters that glue their neighbours (no break before or after). */
const GLUE = new Set([
	0x00A0,
	0x202F,
	0x2007,
	0x2060,
	0xFEFF,
	0x034F,
	0x2011
]);

/** Characters a line must not start with, even after a space. */
const NO_START = new Set(Array.from(
	")]}!?,.;:/»›،؛؟۔‼⁇⁈⁉、。，．：；！？）］｝」』】〕〉》〗〙〛ゝゞーァィゥェォッャュョヮヵヶぁぃぅぇぉっゃゅょゎゕゖ々〻‐゠–〜…",
	c => c.codePointAt(0)!
));

/** Characters a line must not end with. */
const NO_END = new Set(Array.from(
	"([{«‹¿¡「『【〔〈《〖〘〚（［｛“‘",
	c => c.codePointAt(0)!
));

/** Hyphens a line may break after, between letters. */
const HYPHENS = new Set([ 0x002D, 0x2010, 0x2012, 0x2013, 0x00AD ]);

/** Scripts written without spaces, broken at dictionary word boundaries. */
const DICTIONARY = new Set([ "thai", "lao ", "khmr", "mymr" ]);

/** Scripts broken between any two characters (ideographs, kana). */
const IDEOGRAPHIC = new Set([ "hani", "kana" ]);

/**
 * Whether a code point is a letter (a rough test: has a script, or is a letter
 * in Unicode).
 */
function isLetter(code: number): boolean {
	return /\p{L}/u.test(String.fromCodePoint(code));
}

/** Whether a code point is a space a line may break after. */
export function isBreakSpace(code: number): boolean {
	return SPACES.has(code);
}

/** Dictionary word starts in a stretch of text written without spaces. */
function wordStarts(text: string, locale: string): Set<number> {
	const starts = new Set<number>();
	const Segmenter = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter;

	if (!Segmenter) {
		return starts;
	}

	for (const { index } of new Segmenter(
		locale,
		{ granularity: "word" }
	).segment(text)) {
		starts.add(index);
	}

	return starts;
}

/**
 * Where lines may break in a paragraph: the indices of `codes` a new line may
 * start at.
 *
 * @remarks
 * A practical subset of the Unicode Line Breaking Algorithm (UAX #14): after
 * spaces (but not before closing punctuation), after hyphens and dashes between
 * letters, after zero-width spaces, between ideographs and kana (keeping the
 * CJK no-start and no-end punctuation rules), and at word boundaries in Thai,
 * Lao, Khmer and Myanmar (from `Intl.Segmenter`). No-break spaces and word
 * joiners glue their neighbours.
 *
 * @see {@link https://www.unicode.org/reports/tr14/ | UAX #14}
 */
export function breakOpportunities(
	codes: readonly [ number, number ][]
): Set<number> {
	const points = codes.map(([ code ]) => code);
	const opportunities = new Set<number>();
	const scripts = points.map(scriptOf);

	// Dictionary breaks for scripts without spaces.
	for (let i = 0; i < points.length;) {
		const script = scripts[ i ];

		if (!script || !DICTIONARY.has(script)) {
			i++;
			continue;
		}

		let end = i;

		while (end < points.length
			&& (scripts[ end ] === script
				|| (scripts[ end ] === null && !SPACES.has(points[ end ])))) {
			end++;
		}

		const text = String.fromCodePoint(...points.slice(i, end));

		const starts = wordStarts(
			text,
			script === "thai"
				? "th"
				: script === "lao " ? "lo" : script === "khmr" ? "km" : "my"
		);

		let offset = 0;

		for (let k = i; k < end; k++) {
			if (k > i && starts.has(offset)) {
				opportunities.add(k);
			}

			offset += points[ k ] > 0xFFFF ? 2 : 1;
		}

		i = end;
	}

	for (let i = 1; i < points.length; i++) {
		const previous = points[ i - 1 ];
		const current = points[ i ];

		// Never inside a cluster (a base and its marks), nor next to glue.
		if (codes[ i ][ 1 ] === codes[ i - 1 ][ 1 ]
			|| GLUE.has(previous)
			|| GLUE.has(current)
			|| NO_START.has(current)
			|| NO_END.has(previous)) {
			opportunities.delete(i);
			continue;
		}

		if (SPACES.has(previous) && !SPACES.has(current)) {
			opportunities.add(i);
		} else if (previous === 0x200B) {
			opportunities.add(i);
		} else if (HYPHENS.has(previous)
			&& i >= 2
			&& isLetter(points[ i - 2 ])
			&& isLetter(current)) {
			opportunities.add(i);
		} else if (previous === 0x2014
			|| (current === 0x2014 && !SPACES.has(previous))) {
			opportunities.add(i);
		} else if ((IDEOGRAPHIC.has(scripts[ i ] ?? "") || IDEOGRAPHIC.has(scripts[ i - 1 ] ?? ""))
			&& !SPACES.has(current)) {
			opportunities.add(i);
		}
	}

	return opportunities;
}
