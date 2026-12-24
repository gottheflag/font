/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Dict } from "./types.js";

/** CFF2 `blend` operator inside a DICT. */
const BLEND = 23;

/** Nibbles of a real number: digits, `.`, `E`, `E-`, reserved, `-`. */
const NIBBLES = "0123456789.E?? -";

/** Read a real number; returns the value and the offset after it. */
function readReal(view: DataView, at: number): [ number, number ] {
	let text = "";

	for (;;) {
		const byte = view.getUint8(at++);

		for (const nibble of [ byte >> 4, byte & 15 ]) {
			if (nibble === 15) {
				return [ Number.parseFloat(text) || 0, at ];
			}

			text += nibble === 12 ? "E-" : NIBBLES[ nibble ];
		}
	}
}

/**
 * Parse a DICT in `[ start, end )`.
 *
 * @remarks
 * CFF2 `blend` operands are dropped: only hinting values are blended, and the
 * reader doesn't use them.
 *
 * @see {@link
 * https://adobe-type-tools.github.io/font-tech-notes/pdfs/5176.CFF.pdf
 * | CFF specification, DICT Data}
 */
export function readDict(view: DataView, start: number, end: number): Dict {
	const dict: Dict = new Map();
	let operands: number[] = [];
	let at = start;

	while (at < end) {
		const b0 = view.getUint8(at++);

		if (b0 <= 27) {
			let operator = b0;

			if (b0 === 12) {
				operator = 1200 + view.getUint8(at++);
			}

			if (operator === BLEND) {
				operands = [];
				continue;
			}

			dict.set(operator, operands);
			operands = [];
		} else if (b0 === 28) {
			operands.push(view.getInt16(at));
			at += 2;
		} else if (b0 === 29) {
			operands.push(view.getInt32(at));
			at += 4;
		} else if (b0 === 30) {
			const [ value, next ] = readReal(view, at);

			operands.push(value);
			at = next;
		} else if (b0 >= 32 && b0 <= 246) {
			operands.push(b0 - 139);
		} else if (b0 >= 247 && b0 <= 250) {
			operands.push((b0 - 247) * 256 + view.getUint8(at++) + 108);
		} else if (b0 >= 251 && b0 <= 254) {
			operands.push(-(b0 - 251) * 256 - view.getUint8(at++) - 108);
		}
	}

	return dict;
}
