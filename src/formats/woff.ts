/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { writeFile } from "node:fs/promises";
import type { FormatOptions } from "../options.js";
import type { Context } from "../types.js";
import { Format } from "../core/format.js";
import { compile } from "../sfnt/compile.js";
import { encodeWOFF } from "./encode-woff.js";

/** WOFF 1.0 (`.woff`) output. */
export class WOFF extends Format<FormatOptions> {
	type = "woff";
	extension = "woff";

	async write(ctx: Context): Promise<string> {
		await writeFile(this.path, encodeWOFF(compile(ctx)));

		return this.path;
	}
}
