/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Writer } from "../sfnt/writer.js";
import type { OS2Input } from "./types.js";

/** Set Unicode range bits for the Private Use Areas actually used. */
function unicodeRanges(
	codepoints: number[]
): [ number, number, number, number ] {
	const ranges: [ number, number, number, number ] = [ 0, 0, 0, 0 ];

	const set = (bit: number) => {
		ranges[ bit >> 5 ] = (ranges[ bit >> 5 ] | (1 << (bit & 31))) >>> 0;
	};

	for (const cp of codepoints) {
		if (cp >= 0xE000 && cp <= 0xF8FF) {
			set(60);
		} // Private Use Area (plane 0)

		if (cp > 0xffff) {
			set(57);
		} // Non-Plane 0

		if (cp >= 0xF0000) {
			set(90);
		} // Private Use (planes 15–16)
	}

	return ranges;
}

/** `achVendID`: 4 printable ASCII characters, space padded. */
function vendorID(vendor?: string): string {
	const clean = (vendor ?? "").replace(/[^\x20-\x7e]/g, "").slice(0, 4);

	return (clean || "NONE").padEnd(4, " ");
}

/**
 * Encode the `OS/2` table, version 4 (96 bytes).
 *
 * Typo metrics equal the em-square ascent/descent (`USE_TYPO_METRICS` is set);
 * Win metrics cover the em square and every glyph's bounding box to avoid
 * clipping.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/os2 |
 * OS/2 table}
 * @internal
 */
export function encodeOS2(input: OS2Input): Uint8Array {
	const { unitsPerEm: upm, metrics } = input;
	const [ r1, r2, r3, r4 ] = unicodeRanges(input.codepoints);
	const first = input.codepoints.length ? Math.min(...input.codepoints) : 0;
	const last = input.codepoints.length ? Math.max(...input.codepoints) : 0;

	const writer = new Writer()
		.uint16(4) // version
		.int16(metrics.averageAdvanceWidth) // xAvgCharWidth
		.uint16(400) // usWeightClass: Regular
		.uint16(5) // usWidthClass: Medium
		.uint16(input.installable ? 0x0000 : 0x0002) // fsType
		.int16(Math.round(upm * 0.65)).int16(Math.round(upm * 0.6)) // ySubscriptX/YSize
		.int16(0).int16(Math.round(upm * 0.075)) // ySubscriptX/YOffset
		.int16(Math.round(upm * 0.65)).int16(Math.round(upm * 0.6)) // ySuperscriptX/YSize
		.int16(0).int16(Math.round(upm * 0.35)) // ySuperscriptX/YOffset
		.int16(Math.round(upm * 0.05)) // yStrikeoutSize
		.int16(Math.round(upm * 0.25)) // yStrikeoutPosition
		.int16(0); // sFamilyClass

	for (let i = 0; i < 10; i++) {
		writer.uint8(0);
	} // PANOSE: any

	writer
		.uint32(r1).uint32(r2).uint32(r3).uint32(r4)
		.ascii(vendorID(input.vendor))
		.uint16(0x0040 | 0x0080) // fsSelection: REGULAR | USE_TYPO_METRICS
		.uint16(Math.min(first, 0xffff)) // usFirstCharIndex
		.uint16(Math.min(last, 0xffff)) // usLastCharIndex
		.int16(input.ascent) // sTypoAscender
		.int16(-input.descent) // sTypoDescender
		.int16(0) // sTypoLineGap
		.uint16(Math.max(input.ascent, metrics.yMax, 0)) // usWinAscent
		.uint16(Math.max(input.descent, -metrics.yMin, 0)) // usWinDescent
		.uint32(0).uint32(0) // ulCodePageRange1/2
		.int16(0) // sxHeight (no Latin x)
		.int16(0) // sCapHeight
		.uint16(0) // usDefaultChar
		.uint16(0x20) // usBreakChar
		.uint16(0); // usMaxContext

	return writer.toBuffer();
}
