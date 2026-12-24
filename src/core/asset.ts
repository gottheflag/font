/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AssetOptions } from "../options.js";
import type { Context } from "../types.js";

/**
 * Base class for build assets (CSS, HTML preview, JSON manifest, or your own).
 * Assets run after all formats are written, so `ctx.formats` lists the font
 * files.
 */
export abstract class Asset<Options extends AssetOptions = AssetOptions> {
	/**
	 * Phantom field carrying the options type for
	 * `font.format()`/`font.asset()` inference.
	 */
	declare readonly options?: Options;
	/** File extension without the dot. */
	abstract extension: string;
	/** File name without extension. Set by the builder. */
	name = "";
	/** Output directory. Set by the builder. */
	out = "";

	/**
	 * Generate and write the asset.
	 *
	 * @returns The written file path.
	 */
	abstract generate(ctx: Context, options: Options): Promise<string>;
}
