/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Asset } from "../core/asset.js";
import type { Context } from "../types.js";
import { templateData } from "./template.js";
import type { TemplateData } from "./types.js";
import type { CSSOptions } from "./options.js";
import { renderCSS } from "./render-css.js";

/**
 * CSS stylesheet with `@font-face` and icon classes.
 *
 * @example
 * ```ts
 * font.asset(CSS, { prefix: "gi-" }); // <i class="gi-home"></i>
 * ```
 */
export class CSS extends Asset<CSSOptions> {
	extension = "css";
	prefix = "";
	tag = "i";
	selector?: string;
	template?: (data: TemplateData) => string;

	async generate(ctx: Context): Promise<string> {
		if (this.template != null && typeof this.template !== "function") {
			throw new TypeError("CSS: `template` must be a function (data) => string");
		}

		const file = join(this.out, `${this.name}.${this.extension}`);
		const data = templateData(ctx, file, this);

		await writeFile(file, (this.template ?? renderCSS)(data), "utf8");

		return file;
	}
}
