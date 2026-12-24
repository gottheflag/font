/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Writer } from "../sfnt/writer.js";
import type { FontMetrics } from "./types.js";

/**
 * Encode the `hhea` table (36 bytes).
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/hhea |
 * hhea table}
 * @internal
 */
export function encodeHhea(
	ascent: number,
	descent: number,
	metrics: FontMetrics,
	numberOfHMetrics: number
): Uint8Array {
	return new Writer()
		.uint16(1).uint16(0) // version 1.0
		.int16(ascent) // ascender
		.int16(-descent) // descender (negative below the baseline)
		.int16(0) // lineGap
		.uint16(metrics.advanceWidthMax)
		.int16(metrics.minLeftSideBearing)
		.int16(metrics.minRightSideBearing)
		.int16(metrics.xMaxExtent)
		.int16(1) // caretSlopeRise (vertical caret)
		.int16(0) // caretSlopeRun
		.int16(0) // caretOffset
		.int16(0).int16(0).int16(0).int16(0) // reserved
		.int16(0) // metricDataFormat
		.uint16(numberOfHMetrics)
		.toBuffer();
}
