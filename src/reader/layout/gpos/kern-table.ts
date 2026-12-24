/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { MARK } from "../common/flags.js";
import type { GlyphInfo } from "../types.js";

const HORIZONTAL = 0x01;
const CROSS_STREAM = 0x04;

/** Kerning value of a pair in a format 0 subtable at `at`. */
function pairValue(
	view: DataView,
	at: number,
	left: number,
	right: number
): number {
	const key = left * 65536 + right;
	let low = 0;
	let high = view.getUint16(at + 6) - 1;

	while (low <= high) {
		const middle = (low + high) >> 1;
		const pair = at + 14 + middle * 6;
		const value = view.getUint16(pair) * 65536 + view.getUint16(pair + 2);

		if (value < key) {
			low = middle + 1;
		} else if (value > key) {
			high = middle - 1;
		} else {
			return view.getInt16(pair + 4);
		}
	}

	return 0;
}

/**
 * Kern with the legacy `kern` table (Windows version 0, format 0 subtables) for
 * fonts without GPOS kerning. Marks are skipped; each kern is split between the
 * pair as HarfBuzz does.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/kern
 * | kern}
 */
export function applyKernTable(view: DataView, buffer: GlyphInfo[]): void {
	if (view.getUint16(0) !== 0) {
		return;
	}

	const tables = view.getUint16(2);
	let at = 4;

	for (let t = 0; t < tables && at + 6 <= view.byteLength; t++) {
		const length = view.getUint16(at + 2);
		const coverage = view.getUint16(at + 4);

		if ((coverage >> 8) === 0
			&& (coverage & HORIZONTAL)
			&& !(coverage & CROSS_STREAM)) {
			let i = buffer.findIndex(info => (info.props & 0xFF) !== MARK);

			while (i >= 0) {
				let j = i + 1;

				while (j < buffer.length
					&& (buffer[ j ].props & 0xFF) === MARK) {
					j++;
				}

				if (j >= buffer.length) {
					break;
				}

				const kern = pairValue(
					view,
					at,
					buffer[ i ].glyph,
					buffer[ j ].glyph
				);

				if (kern) {
					const first = kern >> 1;
					const second = kern - first;

					buffer[ i ].xAdvance += first;
					buffer[ j ].xAdvance += second;
					buffer[ j ].xOffset += second;
				}

				i = j;
			}
		}

		at += length || 6;
	}
}
