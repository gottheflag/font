/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Subtable } from "./types.js";

/** Format 0: one byte per code 0–255. */
function format0(view: DataView, code: number): number {
	return code < 256 && 6 + code < view.byteLength
		? view.getUint8(6 + code)
		: 0;
}

/** Format 4: segments over the BMP, binary searched by end code. */
function format4(view: DataView, code: number): number {
	if (code > 0xFFFF) {
		return 0;
	}

	const segments = view.getUint16(6) >> 1;
	const ends = 14;
	const starts = ends + segments * 2 + 2;
	const deltas = starts + segments * 2;
	const ranges = deltas + segments * 2;
	let low = 0;
	let high = segments - 1;

	while (low <= high) {
		const middle = (low + high) >> 1;
		const end = view.getUint16(ends + middle * 2);

		if (end < code) {
			low = middle + 1;
			continue;
		}

		const start = view.getUint16(starts + middle * 2);

		if (start > code) {
			high = middle - 1;
			continue;
		}

		const delta = view.getUint16(deltas + middle * 2);
		const rangeAt = ranges + middle * 2;
		const range = view.getUint16(rangeAt);

		if (range === 0) {
			return (code + delta) & 0xFFFF;
		}

		const at = rangeAt + range + (code - start) * 2;

		if (at + 2 > view.byteLength) {
			return 0;
		}

		const glyph = view.getUint16(at);

		return glyph === 0 ? 0 : (glyph + delta) & 0xFFFF;
	}

	return 0;
}

/** Format 6: a dense array from `firstCode`. */
function format6(view: DataView, code: number): number {
	const index = code - view.getUint16(6);

	return index >= 0 && index < view.getUint16(8)
		? view.getUint16(10 + index * 2)
		: 0;
}

/** Format 10: a dense 32-bit array from `startCharCode`. */
function format10(view: DataView, code: number): number {
	const index = code - view.getUint32(12);

	return index >= 0 && index < view.getUint32(16)
		? view.getUint16(20 + index * 2)
		: 0;
}

/**
 * Formats 12 and 13: groups of code ranges, binary searched. Format 12 counts
 * up from the start glyph; format 13 maps the whole range to one glyph.
 */
function groups(view: DataView, code: number, constant: boolean): number {
	let low = 0;

	let high = Math.min(
		view.getUint32(12),
		Math.floor((view.byteLength - 16) / 12)
	) - 1;

	while (low <= high) {
		const middle = (low + high) >> 1;
		const group = 16 + middle * 12;

		if (view.getUint32(group + 4) < code) {
			low = middle + 1;
		} else if (view.getUint32(group) > code) {
			high = middle - 1;
		} else {
			const glyph = view.getUint32(group + 8);

			return constant ? glyph : glyph + code - view.getUint32(group);
		}
	}

	return 0;
}

/** Glyph index for `code` in the subtable, 0 when unmapped. */
export function lookup(subtable: Subtable, code: number): number {
	const { view } = subtable;

	switch (subtable.format) {
		case 0:
			return format0(view, code);
		case 4:
			return format4(view, code);
		case 6:
			return format6(view, code);
		case 10:
			return format10(view, code);
		case 12:
			return groups(view, code, false);
		case 13:
			return groups(view, code, true);
		default:
			return 0;
	}
}
