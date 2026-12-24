/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { bytesOf, tagAt, viewOf } from "../binary/view.js";
import type { FontBytes } from "../types.js";
import { assembleSFNT } from "../sfnt/assemble.js";
import type { Decompress, TableData } from "./types.js";

const SIGNATURE = 0x774F4646; // "wOFF"

const HEADER_SIZE = 44;

const RECORD_SIZE = 20;

/**
 * Unwrap a WOFF file into the TrueType or OpenType font inside it, ready for
 * `FontFile.parse`.
 *
 * @param inflate - Decompresses zlib data. In Node: `zlib.inflateSync`. In
 * browsers, wrap `new DecompressionStream("deflate")`; the result is then a
 * promise.
 *
 * @example
 * ```ts
 * import { inflateSync } from "node:zlib";
 *
 * const font = FontFile.parse(decodeWOFF(bytes, inflateSync));
 * ```
 *
 * @see {@link https://www.w3.org/TR/WOFF/ | WOFF 1.0}
 */
export function decodeWOFF(
	bytes: FontBytes,
	inflate: Decompress<Uint8Array>
): Uint8Array;

export function decodeWOFF(
	bytes: FontBytes,
	inflate: Decompress<Promise<Uint8Array>>
): Promise<Uint8Array>;

export function decodeWOFF(
	bytes: FontBytes,
	inflate: Decompress<Uint8Array | Promise<Uint8Array>>
): Uint8Array | Promise<Uint8Array> {
	const data = bytesOf(bytes);
	const view = viewOf(data);

	if (view.byteLength < HEADER_SIZE || view.getUint32(0) !== SIGNATURE) {
		throw new Error("Not a WOFF file");
	}

	const flavor = view.getUint32(4);
	const count = view.getUint16(12);
	const tags: string[] = [];
	const contents: (Uint8Array | Promise<Uint8Array>)[] = [];

	for (let i = 0; i < count; i++) {
		const record = HEADER_SIZE + i * RECORD_SIZE;
		const offset = view.getUint32(record + 4);
		const compressed = view.getUint32(record + 8);
		const length = view.getUint32(record + 12);

		if (offset + compressed > data.length) {
			throw new Error("WOFF table data is truncated");
		}

		const stored = data.subarray(offset, offset + compressed);

		tags.push(tagAt(view, record));
		contents.push(compressed < length ? inflate(stored) : stored);
	}

	const build = (tables: Uint8Array[]): Uint8Array => assembleSFNT([ {
		flavor,
		tables: tables.map((table, i): TableData => ({
			tag: tags[ i ],
			data: table
		}))
	} ]);

	if (contents.some(content => content instanceof Promise)) {
		return Promise.all(contents).then(build);
	}

	return build(contents as Uint8Array[]);
}
