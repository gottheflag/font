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
import type { HTMLOptions } from "./options.js";
import { renderHTML } from "./render-html.js";

/** Standalone HTML preview page for the font. */
export class HTML extends Asset<HTMLOptions> {
	extension = "html";
	prefix = "";
	tag = "i";
	title?: string;
	template?: (data: TemplateData) => string;

	async generate(ctx: Context): Promise<string> {
		if (this.template != null && typeof this.template !== "function") {
			throw new TypeError("HTML: `template` must be a function (data) => string");
		}

		const file = join(this.out, `${this.name}.${this.extension}`);
		const data = templateData(ctx, file, this);

		const html = this.template
			? this.template(data)
			: renderHTML(data, this.title);

		await writeFile(file, html, "utf8");

		return file;
	}
}
