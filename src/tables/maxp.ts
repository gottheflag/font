/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Writer } from "../sfnt/writer.js";
import type { FontMetrics } from "./types.js";

/**
 * Encode the `maxp` table, version 1.0 (32 bytes). No hinting instructions are
 * emitted.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/maxp |
 * maxp table}
 * @internal
 */
export function encodeMaxp(
	numGlyphs: number,
	metrics: FontMetrics
): Uint8Array {
	return new Writer()
		.uint32(0x00010000) // version 1.0
		.uint16(numGlyphs)
		.uint16(metrics.maxPoints)
		.uint16(metrics.maxContours)
		.uint16(0) // maxCompositePoints
		.uint16(0) // maxCompositeContours
		.uint16(1) // maxZones (no twilight zone)
		.uint16(0) // maxTwilightPoints
		.uint16(0) // maxStorage
		.uint16(0) // maxFunctionDefs
		.uint16(0) // maxInstructionDefs
		.uint16(0) // maxStackElements
		.uint16(0) // maxSizeOfInstructions
		.uint16(0) // maxComponentElements
		.uint16(0) // maxComponentDepth
		.toBuffer();
}
