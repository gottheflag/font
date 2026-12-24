/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Context, Glyph } from "../types.js";
import type { SourceOptions } from "./types.js";

/**
 * Base class for glyph sources. The builder creates one instance per
 * `font.source()` call, copies the options onto it, and calls {@link
 * Source.load}.
 */
export abstract class Source<Options extends SourceOptions = SourceOptions> {
	/**
	 * Phantom field carrying the options type for `font.source()` inference.
	 */
	declare readonly options?: Options;

	/**
	 * Load glyphs. Glyph order determines glyph IDs and sequential code points.
	 */
	abstract load(ctx: Context): Promise<Glyph[]>;
}
