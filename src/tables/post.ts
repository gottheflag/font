/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Writer } from "../sfnt/writer.js";

/**
 * Encode the `post` table, version 3.0 (32 bytes, no glyph names).
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/post |
 * post table}
 * @internal
 */
export function encodePost(unitsPerEm: number): Uint8Array {
	return new Writer()
		.uint32(0x00030000) // version 3.0
		.fixed(0) // italicAngle
		.int16(-Math.round(unitsPerEm * 0.075)) // underlinePosition
		.int16(Math.round(unitsPerEm * 0.05)) // underlineThickness
		.uint32(0) // isFixedPitch
		.uint32(0).uint32(0) // min/maxMemType42
		.uint32(0).uint32(0) // min/maxMemType1
		.toBuffer();
}
