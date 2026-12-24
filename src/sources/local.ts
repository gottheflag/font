/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { readdir, readFile } from "node:fs/promises";
import { basename, extname, join, relative } from "node:path";
import { Source } from "../core/source.js";
import type { Glyph } from "../types.js";
import type { LocalOptions } from "./options.js";

/**
 * Load glyphs from `.svg` files in a directory. The glyph name is the file name
 * without extension. Files are loaded in sorted path order so glyph IDs and
 * sequential code points are stable across platforms.
 */
export class Local extends Source<LocalOptions> {
	in = "";
	max?: number;
	recursive = false;

	async load(): Promise<Glyph[]> {
		if (!this.in) {
			throw new Error("Local source: `in` directory is required");
		}

		const entries = await readdir(
			this.in,
			{ withFileTypes: true, recursive: this.recursive }
		);

		const files = entries
			.filter(entry => entry.isFile()
				&& extname(entry.name).toLowerCase() === ".svg")
			.map(entry => join(
				entry.parentPath
					?? (entry as { path?: string }).path
					?? this.in,
				entry.name
			))
			.sort((a, b) => {
				const ra = relative(this.in, a);
				const rb = relative(this.in, b);

				return ra < rb ? -1 : ra > rb ? 1 : 0;
			});

		const limit = this.max ?? Infinity;
		const glyphs: Glyph[] = [];

		for (const file of files.slice(0, limit)) {
			glyphs.push({
				name: basename(file, extname(file)),
				svg: await readFile(file, "utf8")
			});
		}

		return glyphs;
	}
}
