/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { MARK } from "../../layout/common/flags.js";
import { mergeClusters } from "../../layout/gsub/ligature.js";
import type { LayoutContext } from "../../layout/types.js";
import { formMask } from "../../layout/shaper/features.js";
import { arabicForm } from "./presentation-forms.js";

const LAM = 0x0644;

/** Alefs that ligate with lam, and their lam-alef ligatures (isolated). */
const LAM_ALEF = new Map([
	[ 0x0622, 0xFEF5 ],
	[ 0x0623, 0xFEF7 ],
	[ 0x0625, 0xFEF9 ],
	[ 0x0627, 0xFEFB ]
]);

/** Positional feature indices (see ARABIC_FEATURES) → presentation form. */
const FORMS: [ number, number ][] = [ [ 0, 0 ], [ 1, 1 ], [ 6, 2 ], [ 4, 3 ] ];

/**
 * Shape Arabic with Unicode presentation forms, for fonts without positional
 * GSUB features (HarfBuzz's Arabic fallback): letters take their isolated,
 * final, initial or medial presentation glyph when the font has it, and lam +
 * alef become the lam-alef ligature.
 *
 * @param glyphOf - The font's cmap.
 */
export function arabicFallback(
	context: LayoutContext,
	glyphOf: (code: number) => number
): void {
	const { buffer } = context;

	const formOf = (mask: number) => FORMS.find(([ feature ]) => mask & formMask(feature))?.[ 1 ]
		?? -1;

	for (const info of buffer) {
		const form = formOf(info.mask);
		const presentation = form >= 0 ? arabicForm(info.codepoint, form) : 0;
		const glyph = presentation ? glyphOf(presentation) : 0;

		if (glyph
			&& info.glyph === glyphOf(info.codepoint)
			&& info.glyph !== 0) {
			info.glyph = glyph;
			info.props = context.props(glyph, info.props);
		}
	}

	for (let i = 0; i < buffer.length; i++) {
		const lam = buffer[ i ];
		const lamForm = formOf(lam.mask);

		if (lam.codepoint !== LAM
			|| (lamForm !== 2 && lamForm !== 3)
			|| lam.glyph !== glyphOf(arabicForm(LAM, lamForm))) {
			continue;
		}

		let j = i + 1;

		while (j < buffer.length && (buffer[ j ].props & 0xFF) === MARK) {
			j++;
		}

		const alef = buffer[ j ];
		const isolated = alef ? LAM_ALEF.get(alef.codepoint) : undefined;

		if (!alef
			|| isolated === undefined
			|| alef.glyph !== glyphOf(arabicForm(alef.codepoint, 1))) {
			continue;
		}

		// Initial lam gives the isolated ligature, medial lam the final one.
		const ligature = glyphOf(lamForm === 2 ? isolated : isolated + 1);

		if (!ligature) {
			continue;
		}

		mergeClusters(context, i, j);
		lam.glyph = ligature;
		lam.props = context.props(ligature, lam.props);
		buffer.splice(j, 1);
	}
}
