/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { join } from "node:path";
import type { FormatOptions } from "../options.js";
import type { Context } from "../types.js";

/**
 * Base class for font file formats (TTF, WOFF, WOFF2, or your own).
 *
 * The builder creates one instance per `font.format()` call, copies the options
 * onto it, sets `name` and `out`, and calls {@link Format.write}.
 *
 * @example
 * ```ts
 * class Raw extends Format {
 * 	type = "truetype";
 * 	extension = "bin";
 * 	async write(ctx: Context) {
 * 		const file = join(this.out, `${this.name}.${this.extension}`);
 * 		await writeFile(file, compile(ctx).data);
 * 		return file;
 * 	}
 * }
 * ```
 */
export abstract class Format<Options extends FormatOptions = FormatOptions> {
	/**
	 * Phantom field carrying the options type for
	 * `font.format()`/`font.asset()` inference.
	 */
	declare readonly options?: Options;
	/** File extension without the dot (e.g. `"woff2"`). */
	abstract extension: string;
	/** CSS `format()` hint (e.g. `"woff2"`, `"truetype"`). */
	abstract type: string;
	/** File name without extension. Set by the builder. */
	name = "";
	/** Absolute or build-relative output directory. Set by the builder. */
	out = "";

	/**
	 * Write the font file.
	 *
	 * @returns The written file path.
	 */
	abstract write(ctx: Context, options: Options): Promise<string>;

	/** Path of the file this format writes. */
	get path(): string {
		return join(this.out, `${this.name}.${this.extension}`);
	}
}
