/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { OutlineBuilder } from "../outline/builder.js";

/** A CFF INDEX: an array of byte ranges. */
export interface DataIndex {
	readonly count: number;
	/** First byte after the INDEX. */
	readonly end: number;
	/** Byte range `[ start, end )` of entry `i`, relative to the table. */
	range(i: number): [ number, number ];
}

/** A parsed DICT: operator to operands. Two-byte operators are `1200 + b1`. */
export type Dict = Map<number, number[]>;

/** Local data of one Font DICT: its subroutines. */
export interface PrivateData {
	subrs: DataIndex | null;
}

/** What a charstring needs from its font. */
export interface CharstringContext {
	view: DataView;
	globalSubrs: DataIndex;
	localSubrs: DataIndex | null;
	/** CFF2: no widths, no `endchar`, and `blend` / `vsindex` exist. */
	cff2: boolean;
	/**
	 * CFF2: the scalar of each region an item variation data subtable uses, at
	 * the font's location (all 0 at the default instance).
	 */
	scalars(vsindex: number): readonly number[];
	/** Draw a Standard Encoding glyph, for `seac`-style accented glyphs. */
	accent(code: number, dx: number, dy: number, pen: OutlineBuilder): void;
}
