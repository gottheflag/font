/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { bidiClass } from "./bidi-class.js";
import { bracketType, mirrorOf } from "./mirror.js";
import type { BidiClass } from "./types.js";

/** Neutral and isolate types (NI in the algorithm). */
const NEUTRAL = new Set<BidiClass>([
	"B",
	"S",
	"WS",
	"ON",
	"LRI",
	"RLI",
	"FSI",
	"PDI"
]);

/** Explicit formatting characters, which this implementation ignores. */
const EXPLICIT = new Set<BidiClass>([
	"LRE",
	"LRO",
	"RLE",
	"RLO",
	"PDF",
	"BN"
]);

/** Strong direction of a resolved type for N rules: EN and AN count as R. */
function strong(type: BidiClass): "L" | "R" | null {
	if (type === "L") {
		return "L";
	}

	return type === "R" || type === "AL" || type === "EN" || type === "AN"
		? "R"
		: null;
}

/**
 * The paragraph's base direction from its first strong character (rules P2–P3):
 * 1 for right to left, 0 otherwise.
 */
export function paragraphLevel(codes: readonly number[]): number {
	for (const code of codes) {
		const type = bidiClass(code);

		if (type === "L") {
			return 0;
		}

		if (type === "R" || type === "AL") {
			return 1;
		}
	}

	return 0;
}

/**
 * Embedding levels of a line's characters by the Unicode Bidirectional
 * Algorithm (UAX #9): weak types (W1–W7), bracket pairs (N0), neutrals (N1–N2),
 * implicit levels (I1–I2) and trailing whitespace (L1).
 *
 * @remarks
 * Explicit embeddings, overrides and isolates (U+202A–U+202E, U+2066–U+2069)
 * are ignored: their content takes the paragraph's direction.
 *
 * @see {@link https://www.unicode.org/reports/tr9/ | UAX #9}
 */
export function embeddingLevels(
	codes: readonly number[],
	level: number
): number[] {
	const count = codes.length;
	const original = codes.map(bidiClass);

	const types: BidiClass[] = original.map(type => (EXPLICIT.has(type)
		? "BN"
		: type));

	const e: BidiClass = level % 2 ? "R" : "L";
	const sos: BidiClass = e;

	// W1: marks take the type of what precedes them.
	for (let i = 0; i < count; i++) {
		if (types[ i ] === "NSM" || types[ i ] === "BN") {
			const previous = i > 0 ? types[ i - 1 ] : sos;

			types[ i ] = previous === "LRI" || previous === "RLI" || previous === "FSI" || previous === "PDI"
				? "ON"
				: previous;
		}
	}

	// W2, W3: European numbers after Arabic letters are Arabic numbers.
	let lastStrong: BidiClass = sos;

	for (let i = 0; i < count; i++) {
		const type = types[ i ];

		if (type === "L" || type === "R" || type === "AL") {
			lastStrong = type;
		} else if (type === "EN" && lastStrong === "AL") {
			types[ i ] = "AN";
		}
	}

	for (let i = 0; i < count; i++) {
		if (types[ i ] === "AL") {
			types[ i ] = "R";
		}
	}

	// W4: a single separator between two numbers of the same kind.
	for (let i = 1; i + 1 < count; i++) {
		const before = types[ i - 1 ];
		const after = types[ i + 1 ];

		if (types[ i ] === "ES" && before === "EN" && after === "EN") {
			types[ i ] = "EN";
		} else if (types[ i ] === "CS"
			&& before === after
			&& (before === "EN" || before === "AN")) {
			types[ i ] = before;
		}
	}

	// W5: terminators next to European numbers.
	for (let i = 0; i < count; i++) {
		if (types[ i ] !== "ET") {
			continue;
		}

		let end = i;

		while (end < count && types[ end ] === "ET") {
			end++;
		}

		if ((i > 0 && types[ i - 1 ] === "EN")
			|| (end < count && types[ end ] === "EN")) {
			types.fill("EN", i, end);
		}

		i = end - 1;
	}

	// W6: remaining separators and terminators are neutral.
	for (let i = 0; i < count; i++) {
		if (types[ i ] === "ES" || types[ i ] === "ET" || types[ i ] === "CS") {
			types[ i ] = "ON";
		}
	}

	// W7: European numbers after L are L.
	lastStrong = sos;

	for (let i = 0; i < count; i++) {
		const type = types[ i ];

		if (type === "L" || type === "R") {
			lastStrong = type;
		} else if (type === "EN" && lastStrong === "L") {
			types[ i ] = "L";
		}
	}

	resolveBrackets(codes, original, types, e, sos);

	// N1, N2: neutrals between the same direction take it, others take e.
	for (let i = 0; i < count; i++) {
		if (!NEUTRAL.has(types[ i ])) {
			continue;
		}

		let end = i;

		while (end < count && NEUTRAL.has(types[ end ])) {
			end++;
		}

		const before = i > 0 ? strong(types[ i - 1 ]) : strong(sos);
		const after = end < count ? strong(types[ end ]) : strong(sos);
		const resolved: BidiClass = before && before === after ? before : e;

		types.fill(resolved, i, end);
		i = end - 1;
	}

	// I1, I2: implicit levels.
	const levels = types.map(type => {
		if (level % 2 === 0) {
			return type === "R"
				? level + 1
				: type === "AN" || type === "EN" ? level + 2 : level;
		}

		return type === "L" || type === "EN" || type === "AN"
			? level + 1
			: level;
	});

	// L1: separators and trailing whitespace go back to the paragraph level.
	let trailing = true;

	for (let i = count - 1; i >= 0; i--) {
		const type = original[ i ];

		if (type === "S" || type === "B") {
			levels[ i ] = level;
			trailing = true;
		} else if (trailing
			&& (type === "WS"
				|| EXPLICIT.has(type)
				|| type === "LRI"
				|| type === "RLI"
				|| type === "FSI"
				|| type === "PDI")) {
			levels[ i ] = level;
		} else {
			trailing = false;
		}
	}

	return levels;
}

/**
 * N0: give paired brackets the direction of their content, or of their context
 * when the content goes the other way.
 */
function resolveBrackets(
	codes: readonly number[],
	original: readonly BidiClass[],
	types: BidiClass[],
	e: BidiClass,
	sos: BidiClass
): void {
	const pairs: [ number, number ][] = [];
	const stack: [ number, number ][] = [];

	for (let i = 0; i < codes.length; i++) {
		if (types[ i ] !== "ON") {
			continue;
		}

		const kind = bracketType(codes[ i ]);

		if (kind === 1) {
			if (stack.length === 63) {
				break;
			}

			stack.push([ mirrorOf(codes[ i ]), i ]);
		} else if (kind === -1) {
			for (let s = stack.length - 1; s >= 0; s--) {
				// U+2329/U+232A and U+3008/U+3009 are canonically equivalent.
				const want = stack[ s ][ 0 ];

				if (want === codes[ i ]
					|| (want === 0x232A && codes[ i ] === 0x3009)
					|| (want === 0x3009 && codes[ i ] === 0x232A)) {
					pairs.push([ stack[ s ][ 1 ], i ]);
					stack.length = s;
					break;
				}
			}
		}
	}

	pairs.sort((a, b) => a[ 0 ] - b[ 0 ]);

	for (const [ open, close ] of pairs) {
		let inside: "L" | "R" | null = null;
		let found = false;

		for (let i = open + 1; i < close; i++) {
			const direction = strong(types[ i ]);

			if (direction === e) {
				found = true;
				break;
			}

			if (direction) {
				inside = direction;
			}
		}

		let resolved: BidiClass | null = null;

		if (found) {
			resolved = e;
		} else if (inside) {
			let before: "L" | "R" | null = null;

			for (let i = open - 1; i >= 0 && !before; i--) {
				before = strong(types[ i ]);
			}

			before ??= strong(sos);
			resolved = before === inside ? inside : e;
		}

		if (resolved) {
			types[ open ] = resolved;
			types[ close ] = resolved;

			// Marks after a bracket follow it.
			for (const at of [ open, close ]) {
				for (let i = at + 1; i < codes.length
					&& original[ i ] === "NSM"; i++) {
					types[ i ] = resolved;
				}
			}
		}
	}
}
