/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { joiningType } from "./joining-type.js";

const TATWEEL = 0x0640;
const LAM = 0x0644;

/** Alefs that form a ligature with lam: never stretch between them. */
const ALEFS = new Set([
	0x0622,
	0x0623,
	0x0625,
	0x0627,
	0x0671,
	0x0672,
	0x0673,
	0x0675
]);

/** Seen and sad families: their connection is the classic place to stretch. */
const SEEN_SAD = new Set([
	0x0633,
	0x0634,
	0x0635,
	0x0636,
	0x069A,
	0x069B,
	0x069C,
	0x069D,
	0x069E,
	0x06FA,
	0x06FB
]);

/** Letters whose final form takes a kashida before it well. */
const GOOD_FINALS = new Set([
	0x0629,
	0x0647,
	0x062F,
	0x0630,
	0x0631,
	0x0632,
	0x0698,
	0x06C1,
	0x06D5
]);

/** Whether a code point is an Arabic letter that can carry a kashida. */
function isArabicLetter(code: number): boolean {
	return (code >= 0x0620 && code <= 0x064A && code !== TATWEEL)
		|| (code >= 0x066E && code <= 0x06D3) || code === 0x06D5
		|| (code >= 0x06FA
			&& code <= 0x06FF) || (code >= 0x0750 && code <= 0x077F)
		|| (code >= 0x08A0 && code <= 0x08C9);
}

/**
 * Where a justified Arabic line may be stretched with kashidas (tatweels), at
 * most one place per word, best first: after seen and sad, before a final ta
 * marbuta, ha, dal or ra, before any final letter, else the last connection. A
 * place is an index of `codes` to insert the tatweel at: between two joined
 * letters, after the first one's marks, never inside lam-alef.
 */
export function kashidaPoints(codes: readonly number[]): number[] {
	const words: { at: number; rank: number }[][] = [ [] ];
	let previous = -1;

	for (let i = 0; i < codes.length; i++) {
		const code = codes[ i ];
		const type = joiningType(code);

		if (type === "T") {
			continue;
		}

		if (!isArabicLetter(code)) {
			if (words[ words.length - 1 ].length > 0) {
				words.push([]);
			}

			previous = -1;
			continue;
		}

		if (previous >= 0) {
			const before = codes[ previous ];

			const joins = (joiningType(before) === "D" || joiningType(before) === "L")
				&& (type === "D" || type === "R");

			if (joins && !(before === LAM && ALEFS.has(code))) {
				let next = i + 1;

				while (next < codes.length
					&& joiningType(codes[ next ]) === "T") {
					next++;
				}

				const final = next >= codes.length
					|| !isArabicLetter(codes[ next ])
					|| type === "R";

				let rank = 4;

				if (SEEN_SAD.has(before)) {
					rank = 1;
				} else if (final && GOOD_FINALS.has(code)) {
					rank = 2;
				} else if (final) {
					rank = 3;
				}

				words[ words.length - 1 ].push({ at: i, rank });
			}
		}

		previous = i;

		if (type === "R" || type === "U") {
			previous = -1;
		}
	}

	const chosen = words
		.filter(word => word.length > 0)
		.map(word => word.reduce((best, point) => (point.rank <= best.rank
			? point
			: best)));

	return chosen.sort((a, b) => a.rank - b.rank
		|| a.at - b.at).map(point => point.at);
}
