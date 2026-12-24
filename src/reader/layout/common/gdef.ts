/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ItemVariationStore } from "../../variation/item-variation-store.js";
import type { Coordinates } from "../../variation/types.js";
import { glyphClass } from "./class-def.js";
import { coverageIndex } from "./coverage.js";

/**
 * Glyph definitions: glyph classes, mark attachment classes, mark glyph sets
 * and the variation store that GPOS values use.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/gdef
 * | GDEF}
 */
export class GDEF {
	private readonly classDef: number;
	private readonly markClassDef: number;
	private readonly markSets: number;
	readonly store: ItemVariationStore | null;

	constructor(
		private readonly view: DataView | null,
		coordinates: Coordinates
	) {
		const minor = view ? view.getUint16(2) : 0;

		this.classDef = view ? view.getUint16(4) : 0;
		this.markClassDef = view ? view.getUint16(10) : 0;
		this.markSets = view && minor >= 2 ? view.getUint16(12) : 0;

		const store = view && minor >= 3 ? view.getUint32(14) : 0;

		this.store = view && store
			? new ItemVariationStore(view, store, coordinates)
			: null;
	}

	/** Whether the font defines glyph classes. */
	get hasClasses(): boolean {
		return this.classDef !== 0;
	}

	/** 1 base, 2 ligature, 3 mark, 4 component, 0 unknown. */
	glyphClass(glyph: number): number {
		return this.view ? glyphClass(this.view, this.classDef, glyph) : 0;
	}

	/** Mark attachment class (for `MARK_ATTACHMENT_TYPE` lookups). */
	markClass(glyph: number): number {
		return this.view ? glyphClass(this.view, this.markClassDef, glyph) : 0;
	}

	/** Whether mark glyph set `set` contains `glyph`. */
	inMarkSet(set: number, glyph: number): boolean {
		const view = this.view;

		if (!view
			|| this.markSets === 0
			|| set >= view.getUint16(this.markSets + 2)) {
			return false;
		}

		const coverage = this.markSets + view.getUint32(this.markSets
			+ 4
			+ set * 4);

		return coverageIndex(view, coverage, glyph) >= 0;
	}
}
