/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { GlyphInfo, LayoutContext } from "../types.js";

/** Number of 16-bit fields a ValueRecord with `format` has. */
export function valueSize(format: number): number {
	let count = 0;

	for (let bit = format & 0xFF; bit; bit >>= 1) {
		count += bit & 1;
	}

	return count * 2;
}

/**
 * Delta of a Device or VariationIndex table at `offset`. Device tables
 * (pixel-size adjustments) don't apply to outlines and give 0.
 */
export function deviceDelta(context: LayoutContext, offset: number): number {
	if (offset === 0) {
		return 0;
	}

	const { view } = context;

	if (view.getUint16(offset + 4) !== 0x8000) {
		return 0;
	}

	return context.variationDelta(
		view.getUint16(offset),
		view.getUint16(offset + 2)
	);
}

/**
 * Add the ValueRecord at `at` (with `format`) to a glyph. Device offsets are
 * relative to `base`, the record's parent table (the subtable, or the PairSet
 * for pair adjustment format 1).
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/gpos#value-record
 * | ValueRecord}
 */
export function applyValue(
	context: LayoutContext,
	base: number,
	at: number,
	format: number,
	info: GlyphInfo
): void {
	const { view } = context;
	const fields: number[] = [];

	for (let i = 0, bit = 1; bit <= 0x80; bit <<= 1) {
		fields.push(format & bit ? view.getInt16(at + 2 * i++) : 0);
	}

	const device = (field: number, bit: number) => (format & bit && fields[ field ] !== 0
		? deviceDelta(context, base + (fields[ field ] & 0xFFFF))
		: 0);

	info.xOffset += fields[ 0 ] + device(4, 0x10);
	info.yOffset += fields[ 1 ] + device(5, 0x20);
	info.xAdvance += fields[ 2 ] + device(6, 0x40);
	info.yAdvance += fields[ 3 ] + device(7, 0x80);
}
