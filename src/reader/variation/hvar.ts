/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { deltaSetIndex } from "./delta-set-index.js";
import type { ItemVariationStore } from "./item-variation-store.js";

/**
 * Advance width delta of a glyph from `HVAR`.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/hvar
 * | HVAR}
 */
export function advanceDelta(
	view: DataView,
	store: ItemVariationStore,
	glyph: number
): number {
	const [ outer, inner ] = deltaSetIndex(view, view.getUint32(8), glyph);

	return store.delta(outer, inner);
}
