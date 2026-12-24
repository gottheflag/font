/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { bytesOf, viewOf } from "../binary/view.js";
import type { FontBytes } from "../types.js";
import { assembleSFNT } from "../sfnt/assemble.js";
import type { Decompress, TableData } from "../woff/types.js";
import { readDirectory } from "./directory.js";
import { reconstructGlyf } from "./glyf.js";
import { reconstructHmtx } from "./hmtx.js";
import type { Cache, Directory, GlyfResult } from "./types.js";

/** Rebuild the tables of one font, given as directory indices. */
function rebuild(
	directory: Directory,
	indices: number[],
	stream: Uint8Array,
	cache: Cache
): TableData[] {
	const slice = (i: number) => {
		const { streamOffset, streamLength } = directory.tables[ i ];

		if (streamOffset + streamLength > stream.length) {
			throw new Error("WOFF2 table data is truncated");
		}

		return stream.subarray(streamOffset, streamOffset + streamLength);
	};

	const find = (tag: string) => indices.find(i => directory.tables[ i ].tag === tag);
	const glyfIndex = find("glyf");
	let glyf: GlyfResult | undefined;

	if (glyfIndex !== undefined
		&& directory.tables[ glyfIndex ].transform === 0) {
		glyf = cache.glyf.get(glyfIndex);

		if (!glyf) {
			glyf = reconstructGlyf(slice(glyfIndex));
			cache.glyf.set(glyfIndex, glyf);
		}
	}

	return indices.map(index => {
		const cached = cache.tables.get(index);

		if (cached) {
			return cached;
		}

		const entry = directory.tables[ index ];

		const nullTransform = entry.tag === "glyf" || entry.tag === "loca"
			? 3
			: 0;

		let data: Uint8Array;

		if (glyf && entry.tag === "glyf") {
			data = glyf.glyf;
		} else if (glyf && entry.tag === "loca") {
			data = glyf.loca;
		} else if (entry.tag === "hmtx" && entry.transform === 1) {
			const hhea = find("hhea");

			if (!glyf || hhea === undefined) {
				throw new Error("WOFF2 transformed hmtx needs a transformed glyf and an hhea table");
			}

			data = reconstructHmtx(
				slice(index),
				viewOf(slice(hhea)).getUint16(34),
				glyf.xMins
			);
		} else if (entry.transform !== nullTransform) {
			throw new Error(`WOFF2 table "${entry.tag}" uses unknown transform ${entry.transform}`);
		} else {
			data = slice(index);
		}

		const table = {
			tag: entry.tag,
			data
		};

		cache.tables.set(index, table);

		return table;
	});
}

/** Build the font (or collection) from the decompressed stream. */
function build(directory: Directory, stream: Uint8Array): Uint8Array {
	const cache: Cache = {
		tables: new Map(),
		glyf: new Map()
	};

	const fonts = directory.fonts
		?? [
			{
				flavor: directory.flavor,
				tables: directory.tables.map((_, i) => i)
			}
		];

	return assembleSFNT(fonts.map(font => ({
		flavor: font.flavor,
		tables: rebuild(directory, font.tables, stream, cache)
	})));
}

/**
 * Unwrap a WOFF2 file into the TrueType or OpenType font (or collection) inside
 * it, ready for `FontFile.parse`.
 *
 * @remarks
 * The transformed `glyf`, `loca` and `hmtx` tables are rebuilt, so the outlines
 * are exactly the original ones. The rebuilt tables are encoded differently, so
 * the bytes may differ from the font that was compressed.
 *
 * @param decompress - Decompresses Brotli data. In Node:
 * `zlib.brotliDecompressSync`. In browsers, wrap `new
 * DecompressionStream("brotli")` where supported, or a Brotli library; a
 * promise result makes this function return a promise.
 *
 * @example
 * ```ts
 * import { brotliDecompressSync } from "node:zlib";
 *
 * const font = FontFile.parse(decodeWOFF2(bytes, brotliDecompressSync));
 * ```
 *
 * @see {@link https://www.w3.org/TR/WOFF2/ | WOFF 2.0}
 */
export function decodeWOFF2(
	bytes: FontBytes,
	decompress: Decompress<Uint8Array>
): Uint8Array;

export function decodeWOFF2(
	bytes: FontBytes,
	decompress: Decompress<Promise<Uint8Array>>
): Promise<Uint8Array>;

export function decodeWOFF2(
	bytes: FontBytes,
	decompress: Decompress<Uint8Array | Promise<Uint8Array>>
): Uint8Array | Promise<Uint8Array> {
	const data = bytesOf(bytes);
	const directory = readDirectory(viewOf(data));
	const { compressedOffset, compressedLength } = directory;

	if (compressedOffset + compressedLength > data.length) {
		throw new Error("WOFF2 compressed data is truncated");
	}

	const stream = decompress(data.subarray(
		compressedOffset,
		compressedOffset + compressedLength
	));

	if (stream instanceof Promise) {
		return stream.then(raw => build(directory, raw));
	}

	return build(directory, stream);
}
