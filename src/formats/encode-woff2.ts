/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { brotliCompressSync, constants } from "node:zlib";
import type { SFNTFont } from "../sfnt/types.js";
import { Writer } from "../sfnt/writer.js";
import { WOFF2_KNOWN_TAGS } from "../sfnt/woff2-tags.js";

const SIGNATURE = 0x774F4632; // "wOF2"
const HEADER_SIZE = 48;

/**
 * Table directory flags. Transform version 3 on `glyf`/`loca` means "null
 * transform" (tables stored as-is); for every other table version 0 is the null
 * transform.
 */
function flags(tag: string): number {
	const index = WOFF2_KNOWN_TAGS.indexOf(tag);
	const known = index >= 0 ? index : 63;
	const transform = tag === "glyf" || tag === "loca" ? 3 : 0;

	return known | (transform << 6);
}

/**
 * Wrap a TrueType font in a WOFF2 container.
 *
 * All tables use the null transform and are concatenated (unpadded, in
 * directory order) into a single Brotli stream (font mode, quality 11). This is
 * fully spec-compliant; the optional `glyf`/`loca` transform, which shrinks
 * files a little further, is not applied.
 *
 * @see {@link https://www.w3.org/TR/WOFF2/ | WOFF 2.0}
 */
export function encodeWOFF2(font: SFNTFont): Uint8Array {
	const stream = new Writer();

	for (const table of font.tables) {
		stream.bytes(table.data);
	}

	const raw = stream.toBuffer();

	const compressed = brotliCompressSync(raw, {
		params: {
			[constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT,
			[constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
			[constants.BROTLI_PARAM_SIZE_HINT]: raw.length
		}
	});

	const directory = new Writer();

	for (const table of font.tables) {
		const flag = flags(table.tag);

		directory.uint8(flag);

		if ((flag & 0x3f) === 63) {
			directory.tag(table.tag);
		}

		directory.uintBase128(table.length); // origLength (no transformLength with null transforms)
	}

	const dir = directory.toBuffer();

	const unpadded = HEADER_SIZE + dir.length + compressed.length;
	const length = (unpadded + 3) & ~3;

	return new Writer()
		.uint32(SIGNATURE)
		.uint32(0x00010000) // flavor: TrueType
		.uint32(length)
		.uint16(font.tables.length)
		.uint16(0) // reserved
		.uint32(font.data.length) // totalSfntSize
		.uint32(compressed.length) // totalCompressedSize
		.uint16(1).uint16(0) // majorVersion, minorVersion
		.uint32(0).uint32(0).uint32(0) // metaOffset, metaLength, metaOrigLength
		.uint32(0).uint32(0) // privOffset, privLength
		.bytes(dir)
		.bytes(compressed)
		.align(4)
		.toBuffer();
}
