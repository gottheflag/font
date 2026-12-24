/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { binarySearchParams } from "../sfnt/search.js";
import { Writer } from "../sfnt/writer.js";
import type { CmapEntry, Run } from "./types.js";

/**
 * Group sorted entries into runs where code points and glyph IDs both increase
 * by one.
 */
function runs(entries: CmapEntry[]): Run[] {
	const out: Run[] = [];

	for (const { codepoint, gid } of entries) {
		const last = out[ out.length - 1 ];

		if (last
			&& codepoint === last.end + 1
			&& gid === last.gid + (codepoint - last.start)) {
			last.end = codepoint;
		} else {
			out.push({ start: codepoint, end: codepoint, gid });
		}
	}

	return out;
}

/** Format 4 subtable (BMP only). */
function format4(entries: CmapEntry[]): Uint8Array {
	const segments = runs(entries.filter(e => e.codepoint <= 0xfffe));

	// The required final segment.
	segments.push({
		start: 0xffff,
		end: 0xffff,
		gid: 0
	});

	const segCount = segments.length;
	const length = 16 + segCount * 8;

	if (length > 0xffff) {
		throw new RangeError(`cmap format 4 subtable too large (${segCount} segments)`);
	}

	const { searchRange, entrySelector, rangeShift } = binarySearchParams(
		segCount,
		2
	);

	const writer = new Writer()
		.uint16(4) // format
		.uint16(length)
		.uint16(0) // language
		.uint16(segCount * 2)
		.uint16(searchRange)
		.uint16(entrySelector)
		.uint16(rangeShift);

	for (const s of segments) {
		writer.uint16(s.end);
	}

	writer.uint16(0); // reservedPad

	for (const s of segments) {
		writer.uint16(s.start);
	}

	// idDelta: glyph = (codepoint + idDelta) mod 65536; the final segment maps
	// 0xFFFF to 0.
	for (const s of segments) {
		writer.uint16(s.start === 0xffff ? 1 : (s.gid - s.start) & 0xffff);
	}

	for (let i = 0; i < segCount; i++) {
		writer.uint16(0);
	} // idRangeOffset

	return writer.toBuffer();
}

/** Format 12 subtable (full Unicode range). */
function format12(entries: CmapEntry[]): Uint8Array {
	const groups = runs(entries);

	const writer = new Writer()
		.uint16(12) // format
		.uint16(0) // reserved
		.uint32(16 + groups.length * 12) // length
		.uint32(0) // language
		.uint32(groups.length);

	for (const g of groups) {
		writer.uint32(g.start).uint32(g.end).uint32(g.gid);
	}

	return writer.toBuffer();
}

/**
 * Encode the `cmap` table.
 *
 * Always writes a format 4 subtable (Unicode BMP, platforms 0/3 and 3/1). When
 * any code point lies outside the BMP (e.g. the supplementary Private Use
 * Areas), a format 12 subtable is added for platforms 0/4 and 3/10.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/cmap |
 * cmap table}
 * @internal
 */
export function encodeCmap(input: CmapEntry[]): Uint8Array {
	const entries = [ ...input ].sort((a, b) => a.codepoint - b.codepoint);
	const bmp = format4(entries);

	const full = entries.some(e => e.codepoint > 0xffff)
		? format12(entries)
		: null;

	const records = full
		? [ [ 0, 3, 0 ], [ 0, 4, 1 ], [ 3, 1, 0 ], [ 3, 10, 1 ] ]
		: [ [ 0, 3, 0 ], [ 3, 1, 0 ] ];

	const subtables = full ? [ bmp, full ] : [ bmp ];

	const headerSize = 4 + records.length * 8;
	const offsets = [ headerSize, headerSize + bmp.length ];

	const writer = new Writer().uint16(0).uint16(records.length);

	for (const [ platform, encoding, subtable ] of records) {
		writer.uint16(platform).uint16(encoding).uint32(offsets[ subtable ]);
	}

	for (const subtable of subtables) {
		writer.bytes(subtable);
	}

	return writer.toBuffer();
}
