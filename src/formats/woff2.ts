/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { writeFile } from "node:fs/promises";
import type { FormatOptions } from "../options.js";
import type { Context } from "../types.js";
import { Format } from "../core/format.js";
import { compile } from "../sfnt/compile.js";
import { encodeWOFF2 } from "./encode-woff2.js";

/** WOFF 2.0 (`.woff2`) output. */
export class WOFF2 extends Format<FormatOptions> {
	type = "woff2";
	extension = "woff2";

	async write(ctx: Context): Promise<string> {
		await writeFile(this.path, encodeWOFF2(compile(ctx)));

		return this.path;
	}
}
