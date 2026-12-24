/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { brotliDecompressSync, inflateSync } from "node:zlib";

export interface ParsedTable {
	tag: string;
	checksum: number;
	offset: number;
	length: number;
	data: Uint8Array;
}

export function checksum(data: Uint8Array): number {
	const padded = new Uint8Array((data.length + 3) & ~3);

	padded.set(data);

	const view = new DataView(padded.buffer);
	let sum = 0;

	for (let i = 0; i < padded.length; i += 4) {
		sum = (sum + view.getUint32(i)) >>> 0;
	}

	return sum;
}

export function tag(view: DataView, at: number): string {
	return String.fromCharCode(
		view.getUint8(at),
		view.getUint8(at + 1),
		view.getUint8(at + 2),
		view.getUint8(at + 3)
	);
}

/** Parse an SFNT table directory. */
export function parseSFNT(font: Uint8Array): Map<string, ParsedTable> {
	const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
	const tables = new Map<string, ParsedTable>();
	const count = view.getUint16(4);

	for (let i = 0; i < count; i++) {
		const at = 12 + i * 16;
		const t = tag(view, at);
		const offset = view.getUint32(at + 8);
		const length = view.getUint32(at + 12);

		tables.set(
			t,
			{
				tag: t,
				checksum: view.getUint32(at + 4),
				offset,
				length,
				data: font.slice(offset, offset + length)
			}
		);
	}

	return tables;
}

/** Decode a WOFF file into its table bytes. */
export function parseWOFF(file: Uint8Array): Map<string, Uint8Array> {
	const view = new DataView(file.buffer, file.byteOffset, file.byteLength);

	if (tag(view, 0) !== "wOFF") {
		throw new Error("not WOFF");
	}

	if (view.getUint32(8) !== file.length) {
		throw new Error("WOFF length field mismatch");
	}

	const tables = new Map<string, Uint8Array>();

	for (let i = 0; i < view.getUint16(12); i++) {
		const at = 44 + i * 20;
		const offset = view.getUint32(at + 4);
		const comp = view.getUint32(at + 8);
		const orig = view.getUint32(at + 12);
		const raw = file.slice(offset, offset + comp);

		tables.set(
			tag(view, at),
			comp < orig ? new Uint8Array(inflateSync(raw)) : raw
		);
	}

	return tables;
}

const WOFF2_TAGS = [
	"cmap",
	"head",
	"hhea",
	"hmtx",
	"maxp",
	"name",
	"OS/2",
	"post",
	"cvt ",
	"fpgm",
	"glyf",
	"loca"
];

/** Decode a WOFF2 file that uses null transforms into its table bytes. */
export function parseWOFF2(file: Uint8Array): Map<string, Uint8Array> {
	const view = new DataView(file.buffer, file.byteOffset, file.byteLength);

	if (tag(view, 0) !== "wOF2") {
		throw new Error("not WOFF2");
	}

	if (view.getUint32(8) !== file.length) {
		throw new Error("WOFF2 length field mismatch");
	}

	const count = view.getUint16(12);
	const compressedSize = view.getUint32(20);

	let at = 48;

	const base128 = () => {
		let value = 0;

		for (let i = 0; i < 5; i++) {
			const byte = view.getUint8(at++);

			value = value * 128 + (byte & 0x7f);

			if (!(byte & 0x80)) {
				return value;
			}
		}

		throw new Error("bad UIntBase128");
	};

	const entries: Array<{ tag: string; length: number }> = [];

	for (let i = 0; i < count; i++) {
		const flags = view.getUint8(at++);
		const index = flags & 0x3f;
		const t = index === 63 ? tag(view, (at += 4) - 4) : WOFF2_TAGS[ index ];
		const transform = flags >> 6;

		const nullTransform = (t === "glyf" || t === "loca")
			? transform === 3
			: transform === 0;

		if (!nullTransform) {
			throw new Error(`unexpected transform on ${t}`);
		}

		entries.push({ tag: t, length: base128() });
	}

	const stream = new Uint8Array(brotliDecompressSync(file.slice(
		at,
		at + compressedSize
	)));

	const tables = new Map<string, Uint8Array>();
	let offset = 0;

	for (const entry of entries) {
		tables.set(entry.tag, stream.slice(offset, offset + entry.length));
		offset += entry.length;
	}

	if (offset !== stream.length) {
		throw new Error("WOFF2 stream length mismatch");
	}

	return tables;
}

/** Look up a code point in a cmap table (formats 4 and 12). */
export function cmapLookup(cmap: Uint8Array, codepoint: number): number {
	const view = new DataView(cmap.buffer, cmap.byteOffset, cmap.byteLength);
	const records = view.getUint16(2);

	for (let i = 0; i < records; i++) {
		const platform = view.getUint16(4 + i * 8);
		const encoding = view.getUint16(6 + i * 8);
		const offset = view.getUint32(8 + i * 8);
		const format = view.getUint16(offset);

		if (platform !== 3) {
			continue;
		}

		if (format === 12 && encoding === 10) {
			const groups = view.getUint32(offset + 12);

			for (let g = 0; g < groups; g++) {
				const at = offset + 16 + g * 12;
				const start = view.getUint32(at);
				const end = view.getUint32(at + 4);

				if (codepoint >= start && codepoint <= end) {
					return view.getUint32(at + 8) + codepoint - start;
				}
			}

			return 0;
		}

		if (format === 4 && encoding === 1 && codepoint <= 0xffff) {
			const segX2 = view.getUint16(offset + 6);
			const ends = offset + 14;
			const starts = ends + segX2 + 2;
			const deltas = starts + segX2;
			const ranges = deltas + segX2;

			for (let s = 0; s < segX2; s += 2) {
				if (codepoint <= view.getUint16(ends + s)) {
					if (codepoint < view.getUint16(starts + s)
						|| view.getUint16(ranges + s) !== 0) {
						return 0;
					}

					return (codepoint + view.getUint16(deltas + s)) & 0xffff;
				}
			}
		}
	}

	return 0;
}
