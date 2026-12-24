/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { checksum } from "./checksum.js";
import { binarySearchParams } from "./search.js";
import type { TableData, SFNTFont, TableRecord } from "./types.js";
import { Writer } from "./writer.js";

const SFNT_VERSION_TRUETYPE = 0x00010000;

const HEADER_SIZE = 12;

const DIRECTORY_ENTRY_SIZE = 16;

const CHECKSUM_MAGIC = 0xB1B0AFBA;

/** Byte offset of `checkSumAdjustment` inside the `head` table. */
const HEAD_ADJUSTMENT_OFFSET = 8;

/** Sort tables by tag (byte order), as required by the table directory. */
function sortTables(tables: TableData[]): TableData[] {
	for (const table of tables) {
		if (table.tag.length !== 4) {
			throw new Error(`Table tag must be exactly 4 characters, got "${table.tag}"`);
		}
	}

	return [ ...tables ].sort((a, b) => (a.tag < b.tag
		? -1
		: a.tag > b.tag ? 1 : 0));
}

/**
 * Assemble tables into an SFNT container and fill in `head.checkSumAdjustment`.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/otff#organization-of-an-opentype-font
 * | Font organization}
 */
export function buildSFNT(input: TableData[]): SFNTFont {
	const tables = sortTables(input);
	const numTables = tables.length;

	if (!tables.some(t => t.tag === "head")) {
		throw new Error("Missing 'head' table");
	}

	let offset = HEADER_SIZE + numTables * DIRECTORY_ENTRY_SIZE;

	const records: TableRecord[] = tables.map(table => {
		const record: TableRecord = {
			tag: table.tag,
			data: table.data,
			checksum: checksum(table.data),
			offset,
			length: table.data.length
		};

		offset += (table.data.length + 3) & ~3;

		return record;
	});

	const search = binarySearchParams(numTables, DIRECTORY_ENTRY_SIZE);

	const writer = new Writer()
		.uint32(SFNT_VERSION_TRUETYPE)
		.uint16(numTables)
		.uint16(search.searchRange)
		.uint16(search.entrySelector)
		.uint16(search.rangeShift);

	for (const record of records) {
		writer.tag(record.tag).uint32(record.checksum).uint32(record.offset).uint32(record.length);
	}

	for (const record of records) {
		writer.bytes(record.data).align(4);
	}

	const data = writer.toBuffer();

	// checkSumAdjustment = 0xB1B0AFBA - checksum(entire font), computed with
	// the field set to 0.
	const head = records.find(r => r.tag === "head")!;
	const adjustment = (CHECKSUM_MAGIC - checksum(data)) >>> 0;

	new DataView(data.buffer, data.byteOffset).setUint32(
		head.offset + HEAD_ADJUSTMENT_OFFSET,
		adjustment
	);

	for (const record of records) {
		record.data = data.slice(record.offset, record.offset + record.length);
	}

	return {
		data,
		tables: records
	};
}
