/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { GDEF } from "../layout/common/gdef.js";
import { LayoutTable } from "../layout/common/layout-table.js";
import type { FontFile } from "../font-file.js";
import type { ShapingFont } from "../layout/shaper/types.js";

/** What the engine needs from a font, built once per font. */
export function shapingFont(font: FontFile): ShapingFont {
	const source = font.shapingSource();
	const coordinates = source.coordinates;

	const table = (tag: string) => {
		const view = source.view(tag);

		return view ? new LayoutTable(view, coordinates) : null;
	};

	return {
		glyphIndex: source.glyphIndex,
		advance: glyph => glyph < font.glyphCount
			? font.glyphAt(glyph).advance
			: 0,
		gsub: table("GSUB"),
		gpos: table("GPOS"),
		gdef: new GDEF(source.view("GDEF"), coordinates),
		kern: source.view("kern"),
		coordinates,
		space: source.glyphIndex(0x20)
	};
}
