/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Writer } from "../../sfnt/writer.js";
import { Cursor } from "../binary/cursor.js";
import { viewOf } from "../binary/view.js";

/**
 * Rebuild `hmtx` from the WOFF2 transformed `hmtx` table. Left side bearings
 * left out by the encoder are the glyphs' `xMin`.
 *
 * @see {@link https://www.w3.org/TR/WOFF2/#hmtx_table_format | Transformed
 * hmtx table format}
 */
export function reconstructHmtx(
	table: Uint8Array,
	numberOfHMetrics: number,
	xMins: number[]
): Uint8Array {
	const cursor = new Cursor(viewOf(table));
	const flags = cursor.u8();
	const advances: number[] = [];

	for (let i = 0; i < numberOfHMetrics; i++) {
		advances.push(cursor.u16());
	}

	const bearing = (glyph: number, present: boolean) => (present
		? cursor.i16()
		: xMins[ glyph ] ?? 0);

	const out = new Writer();

	for (let i = 0; i < numberOfHMetrics; i++) {
		out.uint16(advances[ i ]).int16(bearing(i, !(flags & 1)));
	}

	for (let i = numberOfHMetrics; i < xMins.length; i++) {
		out.int16(bearing(i, !(flags & 2)));
	}

	return out.toBuffer();
}
