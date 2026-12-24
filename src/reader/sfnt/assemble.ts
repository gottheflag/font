/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { checksum } from "../../sfnt/checksum.js";
import { binarySearchParams } from "../../sfnt/search.js";
import type { TableData } from "../woff/types.js";

const HEADER_SIZE = 12;

const RECORD_SIZE = 16;

const CHECKSUM_MAGIC = 0xB1B0AFBA;

/** Byte offset of `checkSumAdjustment` inside `head`. */
const HEAD_ADJUSTMENT = 8;

/** Write a big-endian uint32. */
function u32(out: Uint8Array, at: number, value: number): void {
	new DataView(out.buffer, out.byteOffset).setUint32(at, value >>> 0);
}

/** Write a big-endian uint16. */
function u16(out: Uint8Array, at: number, value: number): void {
	new DataView(out.buffer, out.byteOffset).setUint16(at, value);
}

/** Write a four-character tag. */
function tag(out: Uint8Array, at: number, text: string): void {
	for (let i = 0; i < 4; i++) {
		out[ at + i ] = text.charCodeAt(i);
	}
}

/** Size of `length` rounded up to a multiple of 4. */
function padded(length: number): number {
	return (length + 3) & ~3;
}

/** Write a table directory (header and records) at `at`. */
function directory(
	out: Uint8Array,
	at: number,
	flavor: number,
	tables: readonly TableData[],
	offsets: ReadonlyMap<TableData, number>
): void {
	const sorted = [ ...tables ].sort((a, b) => (a.tag < b.tag
		? -1
		: a.tag > b.tag ? 1 : 0));

	const search = binarySearchParams(sorted.length, RECORD_SIZE);

	u32(out, at, flavor);
	u16(out, at + 4, sorted.length);
	u16(out, at + 6, search.searchRange);
	u16(out, at + 8, search.entrySelector);
	u16(out, at + 10, search.rangeShift);

	sorted.forEach((table, i) => {
		const record = at + HEADER_SIZE + i * RECORD_SIZE;

		tag(out, record, table.tag);
		u32(out, record + 4, checksum(table.data));
		u32(out, record + 8, offsets.get(table)!);
		u32(out, record + 12, table.data.length);
	});
}

/**
 * Build an SFNT font, or a collection when there are several fonts. Tables
 * shared between fonts (the same object) are stored once.
 *
 * @remarks
 * Table checksums are computed, and for a single font `head`'s
 * `checkSumAdjustment` too, so the result is a valid font file.
 */
export function assembleSFNT(
	sources: readonly { flavor: number; tables: readonly TableData[] }[]
): Uint8Array {
	const collection = sources.length > 1;
	const copies = new Map<TableData, TableData>();

	// `head` is checksummed with `checkSumAdjustment` zeroed.
	const fonts = sources.map(font => ({
		flavor: font.flavor,
		tables: font.tables.map(table => {
			if (table.tag !== "head"
				|| table.data.length < HEAD_ADJUSTMENT + 4) {
				return table;
			}

			let copy = copies.get(table);

			if (!copy) {
				copy = {
					tag: "head",
					data: table.data.slice()
				};
				u32(copy.data, HEAD_ADJUSTMENT, 0);
				copies.set(table, copy);
			}

			return copy;
		})
	}));

	const headerSize = collection ? 12 + fonts.length * 4 : 0;
	let at = headerSize;
	const directories: number[] = [];

	for (const font of fonts) {
		directories.push(at);
		at += HEADER_SIZE + font.tables.length * RECORD_SIZE;
	}

	const offsets = new Map<TableData, number>();

	at = padded(at);

	for (const font of fonts) {
		for (const table of font.tables) {
			if (!offsets.has(table)) {
				offsets.set(table, at);
				at += padded(table.data.length);
			}
		}
	}

	const out = new Uint8Array(at);

	for (const [ table, offset ] of offsets) {
		out.set(table.data, offset);
	}

	if (collection) {
		tag(out, 0, "ttcf");
		u32(out, 4, 0x00010000);
		u32(out, 8, fonts.length);
		directories.forEach((offset, i) => u32(out, 12 + i * 4, offset));
	}

	fonts.forEach((font, i) => directory(
		out,
		directories[ i ],
		font.flavor,
		font.tables,
		offsets
	));

	const head = fonts[ 0 ]?.tables.find(t => t.tag === "head");

	if (!collection && head && head.data.length >= HEAD_ADJUSTMENT + 4) {
		u32(
			out,
			offsets.get(head)! + HEAD_ADJUSTMENT,
			CHECKSUM_MAGIC - checksum(out)
		);
	}

	return out;
}
