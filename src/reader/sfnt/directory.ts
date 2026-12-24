/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { tagAt } from "../binary/view.js";
import type { TableDirectory } from "./types.js";

const HEADER_SIZE = 12;

const RECORD_SIZE = 16;

/**
 * Read the table directory of the font whose header starts at `offset`.
 *
 * @remarks
 * Tables that point outside the data are left out, so a truncated file still
 * opens with whatever tables it has.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/otff#table-directory
 * | Table directory}
 */
export function readDirectory(view: DataView, offset: number): TableDirectory {
	if (offset + HEADER_SIZE > view.byteLength) {
		throw new Error("Font data is too short for a table directory");
	}

	const count = view.getUint16(offset + 4);
	const tables: TableDirectory = new Map();

	if (offset + HEADER_SIZE + count * RECORD_SIZE > view.byteLength) {
		throw new Error("Font table directory is truncated");
	}

	for (let i = 0; i < count; i++) {
		const record = offset + HEADER_SIZE + i * RECORD_SIZE;
		const tableOffset = view.getUint32(record + 8);
		const length = view.getUint32(record + 12);

		if (tableOffset + length <= view.byteLength) {
			tables.set(tagAt(view, record), { offset: tableOffset, length });
		}
	}

	return tables;
}
