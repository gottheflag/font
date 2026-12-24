/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { writeFile } from "node:fs/promises";
import type { FormatOptions } from "../options.js";
import type { Context } from "../types.js";
import { Format } from "../core/format.js";
import { compile } from "../sfnt/compile.js";

/**
 * TrueType (`.ttf`) output.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/otff |
 * OpenType font file}
 */
export class TTF extends Format<FormatOptions> {
	type = "truetype";
	extension = "ttf";

	async write(ctx: Context): Promise<string> {
		await writeFile(this.path, compile(ctx).data);

		return this.path;
	}
}
