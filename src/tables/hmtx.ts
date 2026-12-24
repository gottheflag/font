/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Writer } from "../sfnt/writer.js";
import type { TTGlyph } from "../types.js";

/**
 * Encode the `hmtx` table: one `longHorMetric` per glyph, `.notdef` first.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/hmtx |
 * hmtx table}
 * @internal
 */
export function encodeHmtx(
	glyphs: TTGlyph[],
	notdefAdvance: number
): Uint8Array {
	const writer = new Writer().uint16(notdefAdvance).int16(0);

	for (const glyph of glyphs) {
		writer.uint16(glyph.advanceWidth).int16(glyph.leftSideBearing);
	}

	return writer.toBuffer();
}
