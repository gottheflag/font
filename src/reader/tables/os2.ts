/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { OS2Table } from "./types.js";

/** Read an `int16` when the table is long enough, else 0. */
function i16(view: DataView, offset: number): number {
	return offset + 2 <= view.byteLength ? view.getInt16(offset) : 0;
}

/** Read a `uint16` when the table is long enough, else 0. */
function u16(view: DataView, offset: number): number {
	return offset + 2 <= view.byteLength ? view.getUint16(offset) : 0;
}

/**
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/os2
 * | OS/2}
 */
export function readOS2(view: DataView): OS2Table {
	return {
		version: u16(view, 0),
		weightClass: u16(view, 4),
		widthClass: u16(view, 6),
		fsType: u16(view, 8),
		fsSelection: u16(view, 62),
		typoAscender: i16(view, 68),
		typoDescender: i16(view, 70),
		typoLineGap: i16(view, 72),
		winAscent: u16(view, 74),
		winDescent: u16(view, 76),
		xHeight: i16(view, 86),
		capHeight: i16(view, 88)
	};
}
