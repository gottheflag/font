/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { bidi } from "../bidi/index.js";
import { hebrewForm } from "./presentation-forms.js";
import type { ScriptPlugin, ShapingFont } from "../../layout/shaper/types.js";

/** Fonts without Hebrew mark positioning, which get presentation forms. */
const composing = new WeakMap<ShapingFont, boolean>();

/**
 * Hebrew: right-to-left with the bidi algorithm, and, for fonts that can't
 * position Hebrew marks, letters and marks composed into presentation forms
 * (U+FB1D–U+FB4F), as HarfBuzz does.
 *
 * @example
 * const shaper = Shaper.create([ hebrew ]);
 */
export const hebrew: ScriptPlugin = /* @__PURE__ */ Object.freeze<ScriptPlugin>({
	name: "hebrew",
	scripts: [ "hebr" ],
	bidi,
	compose(font: ShapingFont, base: number, mark: number): number {
		let compose = composing.get(font);

		if (compose === undefined) {
			compose = !font.gpos || !font.gpos.hasFeature([ "hebr" ], null, "mark");
			composing.set(font, compose);
		}

		return compose ? hebrewForm(base, mark) : 0;
	}
});
