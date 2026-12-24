/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Cursor } from "../binary/cursor.js";
import type { TableData } from "../woff/types.js";

/** One table of the WOFF2 directory. */
export interface DirectoryEntry {
	tag: string;
	/** Transform version from the flags: which preprocessing was applied. */
	transform: number;
	/** Size of the table once reconstructed. */
	length: number;
	/** Size of the table inside the decompressed stream. */
	streamLength: number;
	/** Offset of the table inside the decompressed stream. */
	streamOffset: number;
}

/** The WOFF2 header and directories. */
export interface Directory {
	flavor: number;
	tables: DirectoryEntry[];
	/** Fonts of a collection, as table indices; `null` for a single font. */
	fonts: { flavor: number; tables: number[] }[] | null;
	/** Where the Brotli stream starts and how long it is. */
	compressedOffset: number;
	compressedLength: number;
}

/** Reconstructed `glyf` and `loca`, and each glyph's `xMin` for `hmtx`. */
export interface GlyfResult {
	glyf: Uint8Array;
	loca: Uint8Array;
	xMins: number[];
}

/** Tables rebuilt so far, shared between the fonts of a collection. */
export interface Cache {
	tables: Map<number, TableData>;
	glyf: Map<number, GlyfResult>;
}

/** The seven streams of a transformed `glyf`, as cursors. */
export interface Streams {
	contours: Cursor;
	points: Cursor;
	flags: Cursor;
	glyphs: Cursor;
	composites: Cursor;
	bboxes: Cursor;
	instructions: Cursor;
	bboxBitmap: number;
	overlapBitmap: number;
}
