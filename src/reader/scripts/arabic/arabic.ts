/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { arabicFallback } from "./fallback.js";
import { ARABIC_FEATURES, JOINING_SCRIPTS, joiningForms } from "./joining.js";
import { kashidaPoints } from "./kashida.js";
import { bidi } from "../bidi/index.js";
import type { LayoutTable } from "../../layout/common/layout-table.js";
import type { ScriptPlugin, ShapingPlan } from "../../layout/shaper/types.js";

/**
 * Whether the font lacks every positional feature for the script, so the
 * presentation-form fallback is needed.
 */
function needsFallback(gsub: LayoutTable | null, plan: ShapingPlan): boolean {
	if (plan.script !== "arab") {
		return false;
	}

	return !gsub || ![ "isol", "fina", "medi", "init" ].some(tag => gsub.hasFeature(
		[ plan.script ],
		plan.language,
		tag
	));
}

/**
 * Arabic, Syriac, N'Ko and Mandaic: cursive joining (positional forms),
 * HarfBuzz's Arabic feature order, the presentation-form fallback with lam-alef
 * for fonts without positional features, and kashida places for justification.
 * Brings the bidi algorithm for right-to-left text.
 *
 * @example
 * const shaper = Shaper.create([ arabic ]);
 * const font = FontFile.parse(bytes, { shaper });
 *
 * font.text("بسم الله", { size: 32 });
 */
export const arabic: ScriptPlugin = /* @__PURE__ */ Object.freeze<ScriptPlugin>({
	name: "arabic",
	scripts: [ ...JOINING_SCRIPTS ],
	bidi,
	forms: ARABIC_FEATURES,
	stages: (direction: readonly string[]) => [
		[ "rvrn" ],
		[ ...direction, "stch" ],
		[ "ccmp", "locl" ],
		...ARABIC_FEATURES.map(feature => [ feature ]),
		[ "rlig" ],
		[ "rclt", "calt" ],
		[ "mset", "clig", "liga" ]
	],
	formsOf: joiningForms,
	fallback(context, font, plan) {
		if (needsFallback(font.gsub, plan)) {
			arabicFallback(context, font.glyphIndex);
		}
	},
	kashidas: kashidaPoints
});
