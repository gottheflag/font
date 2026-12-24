/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Writer } from "../../sfnt/writer.js";
import { Cursor } from "../binary/cursor.js";
import { viewOf } from "../binary/view.js";
import { read255UInt16 } from "./numbers.js";
import { decodeTriplet } from "./triplet.js";
import type { GlyfResult, Streams } from "./types.js";

const HEADER_SIZE = 36;

const ON_CURVE = 0x01;
const X_SHORT = 0x02;
const Y_SHORT = 0x04;
const REPEAT = 0x08;
const X_SAME_OR_POSITIVE = 0x10;
const Y_SAME_OR_POSITIVE = 0x20;
const OVERLAP_SIMPLE = 0x40;

const ARG_1_AND_2_ARE_WORDS = 0x0001;
const WE_HAVE_A_SCALE = 0x0008;
const MORE_COMPONENTS = 0x0020;
const WE_HAVE_AN_X_AND_Y_SCALE = 0x0040;
const WE_HAVE_A_TWO_BY_TWO = 0x0080;
const WE_HAVE_INSTRUCTIONS = 0x0100;

/** Read bit `i` of a bitmap starting at `offset` (most significant first). */
function bit(view: DataView, offset: number, i: number): boolean {
	return (view.getUint8(offset + (i >> 3)) & (0x80 >> (i & 7))) !== 0;
}

/** Encode one simple glyph in the standard `glyf` format. */
function writeSimple(
	out: Writer,
	x: number[],
	y: number[],
	on: boolean[],
	ends: number[],
	box: number[],
	instructions: Uint8Array,
	overlap: boolean
): void {
	out.int16(ends.length).int16(box[ 0 ]).int16(box[ 1 ]).int16(box[ 2 ]).int16(box[ 3 ]);

	for (const end of ends) {
		out.uint16(end);
	}

	out.uint16(instructions.length).bytes(instructions);

	const flags: number[] = [];
	const xs = new Writer();
	const ys = new Writer();

	for (let i = 0; i < x.length; i++) {
		const dx = x[ i ] - (i > 0 ? x[ i - 1 ] : 0);
		const dy = y[ i ] - (i > 0 ? y[ i - 1 ] : 0);
		let flag = on[ i ] ? ON_CURVE : 0;

		if (i === 0 && overlap) {
			flag |= OVERLAP_SIMPLE;
		}

		if (dx === 0) {
			flag |= X_SAME_OR_POSITIVE;
		} else if (Math.abs(dx) < 256) {
			flag |= X_SHORT | (dx > 0 ? X_SAME_OR_POSITIVE : 0);
			xs.uint8(Math.abs(dx));
		} else {
			xs.int16(dx);
		}

		if (dy === 0) {
			flag |= Y_SAME_OR_POSITIVE;
		} else if (Math.abs(dy) < 256) {
			flag |= Y_SHORT | (dy > 0 ? Y_SAME_OR_POSITIVE : 0);
			ys.uint8(Math.abs(dy));
		} else {
			ys.int16(dy);
		}

		flags.push(flag);
	}

	for (let i = 0; i < flags.length;) {
		let repeat = 0;

		while (i + repeat + 1 < flags.length
			&& flags[ i + repeat + 1 ] === flags[ i ]
			&& repeat < 255) {
			repeat++;
		}

		if (repeat > 0) {
			out.uint8(flags[ i ] | REPEAT).uint8(repeat);
		} else {
			out.uint8(flags[ i ]);
		}

		i += repeat + 1;
	}

	out.bytes(xs.toBuffer()).bytes(ys.toBuffer());
}

/** Length of the component records at the cursor; sets `instructions`. */
function compositeLength(
	cursor: Cursor
): { length: number; instructions: boolean } {
	const start = cursor.offset;
	let flags: number;
	let instructions = false;

	do {
		flags = cursor.u16();
		cursor.skip(2 + (flags & ARG_1_AND_2_ARE_WORDS ? 4 : 2));

		if (flags & WE_HAVE_A_SCALE) {
			cursor.skip(2);
		} else if (flags & WE_HAVE_AN_X_AND_Y_SCALE) {
			cursor.skip(4);
		} else if (flags & WE_HAVE_A_TWO_BY_TWO) {
			cursor.skip(8);
		}

		instructions ||= (flags & WE_HAVE_INSTRUCTIONS) !== 0;
	} while (flags & MORE_COMPONENTS);

	return {
		length: cursor.offset - start,
		instructions
	};
}

/** Take `length` bytes from a stream cursor. */
function take(cursor: Cursor, length: number): Uint8Array {
	const bytes = new Uint8Array(
		cursor.view.buffer,
		cursor.view.byteOffset + cursor.offset,
		length
	);

	cursor.skip(length);

	return bytes.slice();
}

/** Split the transformed table into its streams. */
function streams(
	view: DataView,
	glyphCount: number,
	optionFlags: number
): Streams {
	const sizes: number[] = [];

	for (let i = 0; i < 7; i++) {
		sizes.push(view.getUint32(8 + i * 4));
	}

	let at = HEADER_SIZE;

	const next = (size: number): Cursor => {
		const cursor = new Cursor(view, at);

		at += size;

		return cursor;
	};

	const contours = next(sizes[ 0 ]);
	const points = next(sizes[ 1 ]);
	const flags = next(sizes[ 2 ]);
	const glyphs = next(sizes[ 3 ]);
	const composites = next(sizes[ 4 ]);
	const bboxStart = at;
	const bboxes = next(sizes[ 5 ]);
	const instructions = next(sizes[ 6 ]);
	const bitmapSize = ((glyphCount + 31) >> 5) * 4;

	bboxes.skip(bitmapSize);

	return {
		contours,
		points,
		flags,
		glyphs,
		composites,
		bboxes,
		instructions,
		bboxBitmap: bboxStart,
		overlapBitmap: optionFlags & 1 ? at : -1
	};
}

/**
 * Rebuild `glyf` and `loca` from the WOFF2 transformed `glyf` table.
 *
 * @see {@link https://www.w3.org/TR/WOFF2/#glyf_table_format | Transformed
 * glyf table format}
 */
export function reconstructGlyf(table: Uint8Array): GlyfResult {
	const view = viewOf(table);
	const glyphCount = view.getUint16(4);
	const longOffsets = view.getUint16(6) === 1;
	const s = streams(view, glyphCount, view.getUint16(2));
	const out = new Writer();
	const offsets: number[] = [];
	const xMins: number[] = [];

	for (let glyph = 0; glyph < glyphCount; glyph++) {
		offsets.push(out.offset);

		const contours = s.contours.i16();
		const hasBox = bit(view, s.bboxBitmap, glyph);

		const readBox = () => [
			s.bboxes.i16(),
			s.bboxes.i16(),
			s.bboxes.i16(),
			s.bboxes.i16()
		];

		if (contours === 0) {
			if (hasBox) {
				throw new Error(`WOFF2 empty glyph ${glyph} has a bounding box`);
			}

			xMins.push(0);
			continue;
		}

		if (contours < 0) {
			if (!hasBox) {
				throw new Error(`WOFF2 composite glyph ${glyph} has no bounding box`);
			}

			const box = readBox();
			const start = s.composites.offset;
			const { length, instructions } = compositeLength(s.composites);

			s.composites.offset = start;
			out.int16(-1).int16(box[ 0 ]).int16(box[ 1 ]).int16(box[ 2 ]).int16(box[ 3 ]);
			out.bytes(take(s.composites, length));

			if (instructions) {
				const size = read255UInt16(s.glyphs);

				out.uint16(size).bytes(take(s.instructions, size));
			}

			xMins.push(box[ 0 ]);
			out.align(4);
			continue;
		}

		const ends: number[] = [];
		let total = 0;

		for (let i = 0; i < contours; i++) {
			total += read255UInt16(s.points);
			ends.push(total - 1);
		}

		const x: number[] = [];
		const y: number[] = [];
		const on: boolean[] = [];
		let px = 0;
		let py = 0;

		for (let i = 0; i < total; i++) {
			const flag = s.flags.u8();

			const [ dx, dy, size ] = decodeTriplet(
				flag & 0x7f,
				view,
				s.glyphs.offset
			);

			s.glyphs.skip(size);
			px += dx;
			py += dy;
			x.push(px);
			y.push(py);
			on.push((flag & 0x80) === 0);
		}

		const instructionLength = read255UInt16(s.glyphs);

		const box = hasBox
			? readBox()
			: [
				Math.min(...x),
				Math.min(...y),
				Math.max(...x),
				Math.max(...y)
			];

		const overlap = s.overlapBitmap >= 0
			&& bit(view, s.overlapBitmap, glyph);

		writeSimple(
			out,
			x,
			y,
			on,
			ends,
			box,
			take(s.instructions, instructionLength),
			overlap
		);
		xMins.push(box[ 0 ]);
		out.align(4);
	}

	offsets.push(out.offset);

	const loca = new Writer();

	for (const offset of offsets) {
		if (longOffsets) {
			loca.uint32(offset);
		} else {
			loca.uint16(offset / 2);
		}
	}

	return {
		glyf: out.toBuffer(),
		loca: loca.toBuffer(),
		xMins
	};
}
