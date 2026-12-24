/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Glyph } from "../types.js";

/** Options for {@link Inline}. */
export interface InlineOptions {
	/** Glyphs to add, in order. */
	glyphs: Glyph[];
}

/** Options for {@link Local}. */
export interface LocalOptions {
	/** Directory containing `.svg` files. */
	in: string;
	/** Maximum number of glyphs to load. Default: unlimited. */
	max?: number;
	/** Also load SVGs from subdirectories. Default `false`. */
	recursive?: boolean;
}
