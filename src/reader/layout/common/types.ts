/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/** One lookup: its type, flags and subtable offsets (inside the table). */
export interface Lookup {
	index: number;
	type: number;
	flag: number;
	/** Mark glyph set for `USE_MARK_FILTERING_SET`, else -1. */
	markSet: number;
	subtables: number[];
	/** Glyphs the lookup can start at, computed on first use. */
	first?: Set<number>;
}

/** A lookup to apply, with the features (as a mask) that enabled it. */
export interface PlannedLookup {
	lookup: Lookup;
	mask: number;
	/** Feature value (alternate number for `aalt`-style features). */
	value: number;
}

/** A feature asked for: its tag, the mask bit glyphs carry, its value. */
export interface FeatureRequest {
	tag: string;
	mask: number;
	value: number;
}

/** Matches a buffer glyph against element `i` of a sequence. */
export type Matcher = (glyph: number, i: number) => boolean;

/** A rule, uniform across formats. */
export interface Rule {
	backtrack: number;
	matchBacktrack: Matcher;
	/** Input length, including the first glyph (matched by coverage). */
	input: number;
	/** Matches input element `i` (i ≥ 1). */
	matchInput: Matcher;
	lookahead: number;
	matchLookahead: Matcher;
	records: number;
	recordCount: number;
}
