/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Writer } from "../sfnt/writer.js";
import type { HeadInput } from "./types.js";

/** Seconds between 1904-01-01 (LONGDATETIME epoch) and 1970-01-01. */
const MAC_EPOCH_OFFSET = 2082844800;

/**
 * Encode the `head` table (54 bytes). `checkSumAdjustment` is left at 0 and
 * filled in when the SFNT is assembled.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/head |
 * head table}
 * @internal
 */
export function encodeHead(input: HeadInput): Uint8Array {
	const time = BigInt(Math.max(
		0,
		Math.floor(input.timestamp)
	) + MAC_EPOCH_OFFSET);

	const high = Number(time >> 32n);
	const low = Number(time & 0xffffffffn);
	const { metrics } = input;

	return new Writer()
		.uint16(1).uint16(0) // majorVersion, minorVersion
		.fixed(input.revision) // fontRevision
		.uint32(0) // checkSumAdjustment
		.uint32(0x5F0F3CF5) // magicNumber
		// flags: baseline at y=0 (0), left sidebearing at x=0 (1), integer ppem
		// (3)
		.uint16(0b1011)
		.uint16(input.unitsPerEm)
		.uint32(high).uint32(low) // created
		.uint32(high).uint32(low) // modified
		.int16(metrics.xMin).int16(metrics.yMin).int16(metrics.xMax).int16(metrics.yMax)
		.uint16(0) // macStyle
		.uint16(8) // lowestRecPPEM
		.int16(2) // fontDirectionHint (deprecated, always 2)
		.int16(input.locaFormat) // indexToLocFormat
		.int16(0) // glyphDataFormat
		.toBuffer();
}
