/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { OutlineBuilder } from "../outline/builder.js";
import { ItemVariationStore } from "../variation/item-variation-store.js";
import type { Coordinates } from "../variation/types.js";
import { readCharset } from "./charset.js";
import { drawCharstring } from "./charstring.js";
import { readIndex } from "./data-index.js";
import { readDict } from "./dict.js";
import { selectFont } from "./fd-select.js";
import { standardEncodingSID } from "./standard-encoding.js";
import type {
	CharstringContext,
	DataIndex,
	Dict,
	PrivateData
} from "./types.js";

const CHARSET = 15;
const CHAR_STRINGS = 17;
const PRIVATE = 18;
const SUBRS = 19;
const VSTORE = 24;
const ROS = 1230;
const FD_ARRAY = 1236;
const FD_SELECT = 1237;

/** Deepest `seac` nesting followed (an accent made of accents). */
const MAX_ACCENT_DEPTH = 4;

/** First operand of a DICT entry, or `fallback`. */
function first(dict: Dict, operator: number, fallback = 0): number {
	return dict.get(operator)?.[ 0 ] ?? fallback;
}

/**
 * PostScript outlines (`CFF ` and `CFF2`), decoded one glyph at a time.
 *
 * @remarks
 * Opening reads the headers and the top DICT only; Private DICTs, charsets and
 * the variation store are read the first time a glyph needs them. CFF2 glyphs
 * are drawn at the default instance.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/cff
 * | CFF}
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/cff2
 * | CFF2}
 */
export class CFFOutlines {
	readonly glyphCount: number;
	/** CID-keyed: the charset holds CIDs instead of SIDs. */
	readonly cid: boolean;

	private readonly top: Dict;
	private readonly charStrings: DataIndex;
	private readonly globalSubrs: DataIndex;
	private readonly fonts: Dict[] = [];
	private readonly privates = new Map<number, PrivateData>();
	/** Custom strings (SID 391 and up); CFF2 has none. */
	readonly strings: DataIndex | null;
	private charsetCache: number[] | null = null;
	private store: ItemVariationStore | null | undefined;
	private readonly scalarCache = new Map<number, readonly number[]>();
	private accentDepth = 0;

	/**
	 * @param coordinates - Normalized location for CFF2 blends; empty for
	 * the default instance.
	 */
	constructor(
		private readonly view: DataView,
		readonly cff2: boolean,
		private readonly coordinates: Coordinates = []
	) {
		const headerSize = view.getUint8(2);

		if (cff2) {
			const length = view.getUint16(3);

			this.top = readDict(view, headerSize, headerSize + length);
			this.strings = null;
			this.globalSubrs = readIndex(view, headerSize + length, true);
		} else {
			const names = readIndex(view, headerSize);
			const tops = readIndex(view, names.end);
			const [ start, end ] = tops.range(0);

			this.top = readDict(view, start, end);
			this.strings = readIndex(view, tops.end);
			this.globalSubrs = readIndex(view, this.strings.end);
		}

		if (!this.top.has(CHAR_STRINGS)) {
			throw new Error("CFF font has no CharStrings");
		}

		this.charStrings = readIndex(view, first(this.top, CHAR_STRINGS), cff2);
		this.glyphCount = this.charStrings.count;
		this.cid = this.top.has(ROS);

		if (this.top.has(FD_ARRAY)) {
			const array = readIndex(view, first(this.top, FD_ARRAY), cff2);

			for (let i = 0; i < array.count; i++) {
				const [ start, end ] = array.range(i);

				this.fonts.push(readDict(view, start, end));
			}
		}
	}

	/** SID (or CID) of every glyph; CFF2 has no charset. */
	charset(): number[] | null {
		if (this.cff2) {
			return null;
		}

		this.charsetCache ??= readCharset(
			this.view,
			first(this.top, CHARSET),
			this.glyphCount
		);

		return this.charsetCache;
	}

	/** Draw a glyph. Out-of-range glyphs draw nothing. */
	draw(glyph: number, pen: OutlineBuilder): void {
		if (glyph < 0 || glyph >= this.glyphCount) {
			return;
		}

		const [ start, end ] = this.charStrings.range(glyph);

		drawCharstring(this.context(glyph), start, end, pen);
	}

	/** Everything the charstring of `glyph` needs. */
	private context(glyph: number): CharstringContext {
		return {
			view: this.view,
			globalSubrs: this.globalSubrs,
			localSubrs: this.privateData(this.fontOf(glyph)).subrs,
			cff2: this.cff2,
			scalars: vsindex => this.scalars(vsindex),
			accent: (code, dx, dy, pen) => this.accent(code, dx, dy, pen)
		};
	}

	/** Index of the Font DICT that `glyph` uses; -1 for the top DICT. */
	private fontOf(glyph: number): number {
		if (this.fonts.length === 0) {
			return -1;
		}

		if (!this.top.has(FD_SELECT)) {
			return 0;
		}

		return selectFont(this.view, first(this.top, FD_SELECT), glyph);
	}

	/** The Private DICT data of a Font DICT, read once. */
	private privateData(font: number): PrivateData {
		const cached = this.privates.get(font);

		if (cached) {
			return cached;
		}

		const dict = font < 0 ? this.top : this.fonts[ font ] ?? this.top;
		const [ size, offset ] = dict.get(PRIVATE) ?? [ 0, 0 ];
		let subrs: DataIndex | null = null;

		if (size > 0) {
			const privateDict = readDict(this.view, offset, offset + size);

			if (privateDict.has(SUBRS)) {
				subrs = readIndex(
					this.view,
					offset + first(privateDict, SUBRS),
					this.cff2
				);
			}
		}

		const data = { subrs };

		this.privates.set(font, data);

		return data;
	}

	/** CFF2: region scalars of an item variation data subtable, cached. */
	private scalars(vsindex: number): readonly number[] {
		const cached = this.scalarCache.get(vsindex);

		if (cached) {
			return cached;
		}

		if (this.store === undefined) {
			// The DICT points at a uint16 length followed by the store.
			this.store = this.top.has(VSTORE)
				? new ItemVariationStore(
					this.view,
					first(this.top, VSTORE) + 2,
					this.coordinates
				)
				: null;
		}

		const scalars = this.store?.dataScalars(vsindex) ?? [];

		this.scalarCache.set(vsindex, scalars);

		return scalars;
	}

	/** Draw a Standard Encoding glyph offset by `(dx, dy)`, for `seac`. */
	private accent(
		code: number,
		dx: number,
		dy: number,
		pen: OutlineBuilder
	): void {
		const sid = standardEncodingSID(code);

		const glyph = sid === 0 || this.cid
			? -1
			: this.charset()?.indexOf(sid) ?? -1;

		if (glyph < 0 || this.accentDepth >= MAX_ACCENT_DEPTH) {
			return;
		}

		const [ x, y ] = [ pen.dx, pen.dy ];

		this.accentDepth++;
		pen.dx += dx;
		pen.dy += dy;

		try {
			this.draw(glyph, pen);
		} finally {
			pen.dx = x;
			pen.dy = y;
			this.accentDepth--;
		}
	}
}
