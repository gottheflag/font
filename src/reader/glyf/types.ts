/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/** TrueType points of a glyph, composites already resolved. */
export interface Points {
	x: number[];
	y: number[];
	/** `true` for on-curve points. */
	on: boolean[];
	/** Index of the last point of each contour. */
	ends: number[];
}

/** The `glyf` header of one glyph. */
export interface GlyphHeader {
	contours: number;
	xMin: number;
	yMin: number;
	xMax: number;
	yMax: number;
}

/** Resolves a component glyph to its points. */
export type ComponentResolver = (glyph: number) => Points;

/** One component record of a composite glyph. */
export interface Component {
	glyph: number;
	flags: number;
	/** x offset, or the parent's point to match. */
	arg1: number;
	/** y offset, or the component's point to match. */
	arg2: number;
	/** `true` when the arguments are offsets rather than point numbers. */
	offsets: boolean;
	xx: number;
	xy: number;
	yx: number;
	yy: number;
}

/** A glyph's points with its horizontal phantom points (font units). */
export interface PlacedPoints {
	points: Points;
	/** x of the left phantom point: where the origin sits. */
	left: number;
	/** x of the right phantom point: `right - left` is the advance. */
	right: number;
}
