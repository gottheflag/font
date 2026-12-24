/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Asset } from "../core/asset.js";
import type { AssetOptions } from "../options.js";
import type { Context } from "../types.js";

/**
 * JSON manifest: `{ "name": ..., "codepoints": { "<glyph>": <codepoint> } }`.
 * Useful for keeping code points stable between builds or for typed icon
 * components.
 */
export class Manifest extends Asset<AssetOptions> {
	extension = "json";

	async generate(ctx: Context): Promise<string> {
		const file = join(this.out, `${this.name}.${this.extension}`);

		const codepoints = Object.fromEntries(
			Object.entries(ctx.codepoints).sort(([ a ], [ b ]) => (a < b
				? -1
				: a > b ? 1 : 0))
		);

		await writeFile(
			file,
			JSON.stringify(
				{ name: ctx.font.name, codepoints },
				null,
				"\t"
			) + "\n",
			"utf8"
		);

		return file;
	}
}
