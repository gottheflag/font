/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Vector } from "@gottheflag/etch";
import type { TTPoint, TTGlyph } from "../../types.js";

/** A quadratic segment: control point and end point (the start is implied). */
export interface QuadSegment {
	control: Vector;
	end: Vector;
}

/** A quadratic contour with floating-point coordinates (font units, Y-up). */
export type QuadContour = TTPoint[];

/** Output of {@link buildGlyph}. */
export interface BuiltGlyph {
	glyph: TTGlyph;
	warnings: string[];
}

export type Box = [ number, number, number, number ];
