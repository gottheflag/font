/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Writer } from "../sfnt/writer.js";
import type { TTGlyph } from "../types.js";
import type { GlyfTable } from "./types.js";

const ON_CURVE = 0x01;

const X_SHORT = 0x02;

const Y_SHORT = 0x04;

const REPEAT = 0x08;

const X_SAME_OR_POSITIVE = 0x10;

const Y_SAME_OR_POSITIVE = 0x20;

/**
 * Encode the `glyf` table. GID 0 is an empty `.notdef`; glyph `i` becomes GID
 * `i + 1`. Empty glyphs take zero bytes; each glyph is padded to 4 bytes.
 *
 * Coordinates use the compact delta encoding (1-byte deltas, "same" flags, flag
 * repeats).
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/glyf |
 * glyf table}
 * @internal
 */
export function encodeGlyf(glyphs: TTGlyph[]): GlyfTable {
	const writer = new Writer();
	const offsets: number[] = [ 0 ]; // .notdef: empty

	for (const glyph of glyphs) {
		offsets.push(writer.offset);

		if (glyph.contours.length > 0) {
			writeSimpleGlyph(writer, glyph);
			writer.align(4);
		}
	}

	offsets.push(writer.offset);

	return {
		data: writer.toBuffer(),
		offsets
	};
}

function writeSimpleGlyph(writer: Writer, glyph: TTGlyph): void {
	writer
		.int16(glyph.contours.length)
		.int16(glyph.xMin)
		.int16(glyph.yMin)
		.int16(glyph.xMax)
		.int16(glyph.yMax);

	let end = -1;

	for (const contour of glyph.contours) {
		end += contour.length;
		writer.uint16(end);
	}

	writer.uint16(0); // instructionLength

	const flags: number[] = [];
	const xs = new Writer();
	const ys = new Writer();
	let prevX = 0;
	let prevY = 0;

	for (const contour of glyph.contours) {
		for (const point of contour) {
			const dx = point.x - prevX;
			const dy = point.y - prevY;

			prevX = point.x;
			prevY = point.y;

			let flag = point.onCurve ? ON_CURVE : 0;

			if (dx === 0) {
				flag |= X_SAME_OR_POSITIVE;
			} else if (dx > -256 && dx < 256) {
				flag |= X_SHORT | (dx > 0 ? X_SAME_OR_POSITIVE : 0);
				xs.uint8(Math.abs(dx));
			} else {
				xs.int16(dx);
			}

			if (dy === 0) {
				flag |= Y_SAME_OR_POSITIVE;
			} else if (dy > -256 && dy < 256) {
				flag |= Y_SHORT | (dy > 0 ? Y_SAME_OR_POSITIVE : 0);
				ys.uint8(Math.abs(dy));
			} else {
				ys.int16(dy);
			}

			flags.push(flag);
		}
	}

	for (let i = 0; i < flags.length;) {
		let run = 1;

		while (i + run < flags.length
			&& flags[ i + run ] === flags[ i ]
			&& run < 256) {
			run++;
		}

		if (run > 1) {
			writer.uint8(flags[ i ] | REPEAT).uint8(run - 1);
		} else {
			writer.uint8(flags[ i ]);
		}

		i += run;
	}

	writer.bytes(xs.toBuffer()).bytes(ys.toBuffer());
}
