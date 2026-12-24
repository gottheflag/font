/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { deflateSync } from "node:zlib";
import type { SFNTFont } from "../sfnt/types.js";
import { Writer } from "../sfnt/writer.js";

const SIGNATURE = 0x774F4646; // "wOFF"
const HEADER_SIZE = 44;

const ENTRY_SIZE = 20;

/**
 * Wrap a TrueType font in a WOFF 1.0 container (each table zlib-compressed when
 * that makes it smaller).
 *
 * @see {@link https://www.w3.org/TR/WOFF/ | WOFF 1.0}
 */
export function encodeWOFF(font: SFNTFont): Uint8Array {
	const tables = font.tables.map(table => {
		const compressed = deflateSync(table.data, { level: 9 });

		const data = compressed.length < table.data.length
			? new Uint8Array(compressed)
			: table.data;

		return {
			...table,
			compressed: data
		};
	});

	let offset = HEADER_SIZE + tables.length * ENTRY_SIZE;

	const offsets = tables.map(t => {
		const at = offset;

		offset += (t.compressed.length + 3) & ~3;

		return at;
	});

	// The last table is padded too; the total length includes that padding.
	const writer = new Writer()
		.uint32(SIGNATURE)
		.uint32(0x00010000) // flavor: TrueType
		.uint32(offset) // length
		.uint16(tables.length)
		.uint16(0) // reserved
		.uint32(font.data.length) // totalSfntSize
		.uint16(1).uint16(0) // majorVersion, minorVersion
		.uint32(0).uint32(0).uint32(0) // metaOffset, metaLength, metaOrigLength
		.uint32(0).uint32(0); // privOffset, privLength

	tables.forEach((t, i) => {
		writer.tag(t.tag).uint32(offsets[ i ]).uint32(t.compressed.length).uint32(t.length).uint32(t.checksum);
	});

	for (const t of tables) {
		writer.bytes(t.compressed).align(4);
	}

	return writer.toBuffer();
}
