/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/** Raw table bytes keyed by tag. */
export interface TableData {
	tag: string;
	data: Uint8Array;
}

/** A table as laid out inside an SFNT file. */
export interface TableRecord extends TableData {
	/**
	 * Checksum as stored in the table directory (head computed with
	 * checkSumAdjustment = 0).
	 */
	checksum: number;
	/** Byte offset of the table inside the SFNT file. */
	offset: number;
	/** Unpadded table length. */
	length: number;
}

/** A complete TrueType (SFNT) font. */
export interface SFNTFont {
	/** The font file bytes (`.ttf`). */
	data: Uint8Array;
	/**
	 * Tables in directory order (sorted by tag). `data` is taken from the final
	 * file, so the `head` table already carries the correct
	 * `checkSumAdjustment`.
	 */
	tables: TableRecord[];
}
