/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Source } from "../core/source.js";
import type { Glyph } from "../types.js";
import type { InlineOptions } from "./options.js";

/**
 * Use in-memory glyphs (SVG strings), e.g. generated at runtime or fetched
 * elsewhere.
 *
 * @example
 * ```ts
 * font.source(Inline, { glyphs: [ { name: "dot", svg: '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>' } ] });
 * ```
 */
export class Inline extends Source<InlineOptions> {
	glyphs: Glyph[] = [];

	async load(): Promise<Glyph[]> {
		return this.glyphs.map(glyph => ({ ...glyph }));
	}
}
