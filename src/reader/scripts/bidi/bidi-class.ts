/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { BidiClass } from "./types.js";
import { BIDI_CLASSES, BIDI_RANGES } from "./data.js";

let bidiStarts: number[] | null = null;
let bidiEnds: number[] = [];
let bidiValues: BidiClass[] = [];

/** Decode {@link BIDI_RANGES} once. */
function bidiTable(): number[] {
	if (bidiStarts) {
		return bidiStarts;
	}

	bidiStarts = [];

	let next = 0;

	for (const entry of BIDI_RANGES.split(",")) {
		const [ delta, length, klass ] = entry.split(".").map(part => Number.parseInt(
			part,
			16
		));

		const start = next + delta;

		bidiStarts.push(start);
		bidiEnds.push(start + length);
		bidiValues.push(BIDI_CLASSES[ klass ]);
		next = start + length + 1;
	}

	return bidiStarts;
}

/** The bidi class of a code point (L when not listed). */
export function bidiClass(code: number): BidiClass {
	const starts = bidiTable();
	let low = 0;
	let high = starts.length - 1;

	while (low <= high) {
		const middle = (low + high) >> 1;

		if (bidiEnds[ middle ] < code) {
			low = middle + 1;
		} else if (starts[ middle ] > code) {
			high = middle - 1;
		} else {
			return bidiValues[ middle ];
		}
	}

	return "L";
}
