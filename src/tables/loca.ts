/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Writer } from "../sfnt/writer.js";
import type { LocaFormat } from "./types.js";

/** Pick the smallest `loca` format that can address every offset. */
export function locaFormat(offsets: number[]): LocaFormat {
	const last = offsets[ offsets.length - 1 ] ?? 0;

	return last / 2 <= 0xffff && offsets.every(o => o % 2 === 0) ? 0 : 1;
}

/**
 * Encode the `loca` table.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/loca |
 * loca table}
 * @internal
 */
export function encodeLoca(offsets: number[], format: LocaFormat): Uint8Array {
	const writer = new Writer();

	for (const offset of offsets) {
		if (format === 0) {
			writer.uint16(offset / 2);
		} else {
			writer.uint32(offset);
		}
	}

	return writer.toBuffer();
}
