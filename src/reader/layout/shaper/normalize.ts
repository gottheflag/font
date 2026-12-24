/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { isMark } from "./unicode.js";

/** Zero width joiner and variation selectors extend a cluster too. */
function extendsCluster(code: number): boolean {
	return isMark(code)
		|| code === 0x200D
		|| (code >= 0xFE00 && code <= 0xFE0F)
		|| (code >= 0xE0100 && code <= 0xE01EF);
}

/** Code points of a string. */
function points(text: string): number[] {
	return Array.from(text, c => c.codePointAt(0)!);
}

/** Whether two marks have the same combining class (NFD keeps their order). */
function sameClass(a: number, b: number): boolean {
	const ab = String.fromCodePoint(0x61, a, b);
	const ba = String.fromCodePoint(0x61, b, a);

	return ab.normalize("NFD") === ab && ba.normalize("NFD") === ba;
}

/**
 * HarfBuzz's modified combining classes for Hebrew points and Arabic harakat
 * (fixed-position classes 10–35): Hebrew in the SBL order, shadda before the
 * vowels. Code point → class.
 */
const MODIFIED_CLASS = new Map<number, number>([
	[ 0x05B0, 22 ], [ 0x05B1, 15 ], [ 0x05B2, 16 ], [ 0x05B3, 17 ], [ 0x05B4, 23 ],
	[ 0x05B5, 18 ], [ 0x05B6, 19 ], [ 0x05B7, 20 ], [ 0x05B8, 21 ], [ 0x05C7, 21 ],
	[ 0x05B9, 14 ], [ 0x05BA, 14 ], [ 0x05BB, 24 ], [ 0x05BC, 12 ], [ 0x05BD, 25 ],
	[ 0x05BF, 13 ], [ 0x05C1, 10 ], [ 0x05C2, 11 ], [ 0xFB1E, 26 ],
	[ 0x064B, 28 ], [ 0x064C, 29 ], [ 0x064D, 30 ], [ 0x064E, 31 ], [ 0x064F, 32 ],
	[ 0x0650, 33 ], [ 0x0651, 27 ], [ 0x0652, 34 ], [ 0x0670, 35 ]
]);

/**
 * Reorder runs of Hebrew points and Arabic harakat by their modified classes.
 * Unicode's order keeps them contiguous, so a stable sort of each run is
 * enough.
 */
function modifiedOrder(marks: number[]): void {
	for (let i = 0; i < marks.length; i++) {
		if (!MODIFIED_CLASS.has(marks[ i ])) {
			continue;
		}

		let end = i;

		while (end < marks.length && MODIFIED_CLASS.has(marks[ end ])) {
			end++;
		}

		const run = marks.slice(
			i,
			end
		).sort((a, b) => MODIFIED_CLASS.get(a)! - MODIFIED_CLASS.get(b)!);

		marks.splice(i, end - i, ...run);
		i = end - 1;
	}
}

/** The single code point `base` + `mark` compose to, or -1. */
function compose(base: number, mark: number): number {
	const composed = points(String.fromCodePoint(base, mark).normalize("NFC"));

	return composed.length === 1 ? composed[ 0 ] : -1;
}

/**
 * Normalize one cluster for the font, as HarfBuzz does: characters the font
 * lacks are decomposed, marks are put in canonical order, then each mark
 * composes with the base when the font has the result and no mark of the same
 * class stands between them.
 */
function normalizeCluster(
	original: readonly number[],
	has: (code: number) => boolean,
	extra: ((base: number, mark: number) => number) | undefined
): number[] {
	const decomposed = original.flatMap(code => (has(code)
		? [ code ]
		: points(String.fromCodePoint(code).normalize("NFD"))));

	if (decomposed.length === 1) {
		return has(decomposed[ 0 ]) || !has(original[ 0 ])
			? decomposed
			: [ ...original ];
	}

	const [ first, ...rest ] = decomposed;

	const marks = rest.length > 1
		? points(String.fromCodePoint(0x61, ...rest).normalize("NFD")).slice(1)
		: rest;

	if (marks.length !== rest.length) {
		return decomposed;
	}

	modifiedOrder(marks);

	let base = first;
	const left: number[] = [];

	for (const mark of marks) {
		const blocked = isMark(base)
			|| left.some(other => sameClass(other, mark));

		let composed = blocked ? -1 : compose(base, mark);

		if (!blocked && extra && (composed < 0 || !has(composed))) {
			composed = extra(base, mark) || -1;
		}

		if (composed >= 0 && has(composed)) {
			base = composed;
		} else {
			left.push(mark);
		}
	}

	return [ base, ...left ];
}

/**
 * Normalize clusters for the font: a base and the marks after it form one
 * cluster (they share its UTF-16 offset), normalized by `normalizeCluster`.
 * Uses the platform's Unicode data (`String.prototype.normalize`), so no tables
 * are bundled.
 *
 * @param codes - Code points with their UTF-16 offsets.
 * @param has - Whether the font maps a code point.
 * @param extra - Compositions beyond Unicode's, from script plugins (Hebrew
 * presentation forms for fonts without mark positioning); 0 for none.
 */
export function normalizeClusters(
	codes: readonly [ number, number ][],
	has: (code: number) => boolean,
	extra?: (base: number, mark: number) => number
): [ number, number ][] {
	const result: [ number, number ][] = [];

	for (let i = 0; i < codes.length;) {
		let end = i + 1;

		while (end < codes.length && extendsCluster(codes[ end ][ 0 ])) {
			end++;
		}

		const cluster = codes[ i ][ 1 ];

		for (const code of normalizeCluster(
			codes.slice(i, end).map(([ code ]) => code),
			has,
			extra
		)) {
			result.push([ code, cluster ]);
		}

		i = end;
	}

	return result;
}
