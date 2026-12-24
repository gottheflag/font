/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { WOFF2_KNOWN_TAGS } from "../../sfnt/woff2-tags.js";
import { Cursor } from "../binary/cursor.js";
import { read255UInt16, readBase128 } from "./numbers.js";
import type { Directory, DirectoryEntry } from "./types.js";

const SIGNATURE = 0x774F4632; // "wOF2"

const HEADER_SIZE = 48;

const COLLECTION = 0x74746366; // "ttcf"

/** Whether a table's transform version means "transformed". */
function transformed(tag: string, version: number): boolean {
	return tag === "glyf" || tag === "loca" ? version !== 3 : version !== 0;
}

/**
 * Read the WOFF2 header, table directory and collection directory.
 *
 * @see {@link https://www.w3.org/TR/WOFF2/#table_dir_format | WOFF2 table
 * directory}
 */
export function readDirectory(view: DataView): Directory {
	if (view.byteLength < HEADER_SIZE || view.getUint32(0) !== SIGNATURE) {
		throw new Error("Not a WOFF2 file");
	}

	const flavor = view.getUint32(4);
	const count = view.getUint16(12);
	const cursor = new Cursor(view, HEADER_SIZE);
	const tables: DirectoryEntry[] = [];
	let streamOffset = 0;

	for (let i = 0; i < count; i++) {
		const flags = cursor.u8();
		const known = flags & 0x3f;
		const tag = known === 63 ? cursor.tag() : WOFF2_KNOWN_TAGS[ known ];
		const transform = (flags >> 6) & 3;
		const length = readBase128(cursor);

		const streamLength = transformed(tag, transform)
			? readBase128(cursor)
			: length;

		tables.push({ tag, transform, length, streamLength, streamOffset });
		streamOffset += streamLength;
	}

	let fonts: Directory[ "fonts" ] = null;

	if (flavor === COLLECTION) {
		cursor.u32(); // version
		fonts = [];

		const fontCount = read255UInt16(cursor);

		for (let i = 0; i < fontCount; i++) {
			const tableCount = read255UInt16(cursor);
			const fontFlavor = cursor.u32();
			const indices: number[] = [];

			for (let j = 0; j < tableCount; j++) {
				indices.push(read255UInt16(cursor));
			}

			fonts.push({ flavor: fontFlavor, tables: indices });
		}
	}

	return {
		flavor,
		tables,
		fonts,
		compressedOffset: cursor.offset,
		compressedLength: view.getUint32(20)
	};
}
