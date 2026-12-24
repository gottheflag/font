/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Coordinates } from "../variation/types.js";

/** What the shaper reads from a font. */
export interface ShapingSource {
	/** A table by tag, or `null`. */
	view(tag: string): DataView | null;
	/** Normalized variation coordinates (empty for static fonts). */
	coordinates: Coordinates;
	/** The glyph of a code point through the cmap, 0 when unmapped. */
	glyphIndex(code: number): number;
}
