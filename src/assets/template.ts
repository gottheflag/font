/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { relative, dirname, join } from "node:path";
import type { Context } from "../types.js";
import { cssIdentifier } from "./escape.js";
import type { TemplateData } from "./types.js";

const FORMAT_PRIORITY = [ "woff2", "woff", "truetype", "opentype" ];

/** Collect template data for an asset written to `assetFile`. */
export function templateData(
	ctx: Context,
	assetFile: string,
	options: { prefix?: string; tag?: string; selector?: string }
): TemplateData {
	const rank = (format: string) => {
		const index = FORMAT_PRIORITY.indexOf(format);

		return index < 0 ? FORMAT_PRIORITY.length : index;
	};

	const sources = [ ...ctx.formats ]
		.sort((a, b) => rank(a.type) - rank(b.type))
		.map(format => {
			let url = relative(
				dirname(assetFile),
				join(format.out, `${format.name}.${format.extension}`)
			).replace(/\\/g, "/");

			if (!url.startsWith(".")) {
				url = `./${url}`;
			}

			return {
				url,
				format: format.type
			};
		});

	const glyphs = Object.entries(ctx.codepoints)
		.sort(([ a ], [ b ]) => (a < b ? -1 : a > b ? 1 : 0))
		.map(([ name, codepoint ]) => ({
			name,
			className: cssIdentifier(name),
			codepoint,
			hex: codepoint.toString(16).padStart(4, "0")
		}));

	return {
		fontFamily: ctx.font.name,
		prefix: options.prefix ?? "",
		tag: options.tag ?? "i",
		selector: options.selector,
		sources,
		glyphs
	};
}
