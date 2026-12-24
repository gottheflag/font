/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { GlyphVariations } from "../gvar/glyph-variations.js";
import type { PointDeltas } from "../gvar/types.js";
import type { OutlineBuilder } from "../outline/builder.js";
import type { HorizontalMetric } from "../tables/types.js";
import { composeComponents, readComponents } from "./composite.js";
import { drawPoints } from "./draw.js";
import { readSimple } from "./simple.js";
import type { GlyphHeader, PlacedPoints, Points } from "./types.js";

/** Deepest composite nesting followed before giving up. */
const MAX_DEPTH = 16;

const EMPTY: Points = {
	x: [],
	y: [],
	on: [],
	ends: []
};

/**
 * TrueType outlines (`glyf` and `loca`), decoded one glyph at a time, at the
 * default instance or, with `variations`, at a location of a variable font.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/glyf
 * | glyf}
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/loca
 * | loca}
 */
export class GlyfOutlines {
	constructor(
		private readonly glyf: DataView,
		private readonly loca: DataView,
		private readonly longOffsets: boolean,
		readonly glyphCount: number,
		private readonly metric: (glyph: number) => HorizontalMetric,
		private readonly variations: GlyphVariations | null = null
	) {}

	/**
	 * Byte range of a glyph inside `glyf`; empty for glyphs with no outline.
	 */
	range(glyph: number): [ number, number ] {
		if (glyph < 0 || glyph >= this.glyphCount) {
			return [ 0, 0 ];
		}

		const size = this.longOffsets ? 4 : 2;

		if ((glyph + 2) * size > this.loca.byteLength) {
			return [ 0, 0 ];
		}

		const read = (i: number) => (this.longOffsets
			? this.loca.getUint32(i * 4)
			: this.loca.getUint16(i * 2) * 2);

		const start = read(glyph);
		const end = Math.min(read(glyph + 1), this.glyf.byteLength);

		return end - start >= 10 ? [ start, end ] : [ 0, 0 ];
	}

	/** The glyph's header, or `null` when it has no outline. */
	header(glyph: number): GlyphHeader | null {
		const [ start, end ] = this.range(glyph);

		if (start === end) {
			return null;
		}

		return {
			contours: this.glyf.getInt16(start),
			xMin: this.glyf.getInt16(start + 2),
			yMin: this.glyf.getInt16(start + 4),
			xMax: this.glyf.getInt16(start + 6),
			yMax: this.glyf.getInt16(start + 8)
		};
	}

	/**
	 * The glyph's points, composites resolved and variations applied, with its
	 * phantom points. Points are not shifted: `left` says where the origin is.
	 */
	place(glyph: number, path: number[] = []): PlacedPoints {
		const header = this.header(glyph);
		const { advance, leftSideBearing } = this.metric(glyph);
		let left = (header?.xMin ?? 0) - leftSideBearing;
		let right = left + advance;

		if (!header) {
			const deltas = this.deltas(glyph, [], [], [], left, right);

			return {
				points: EMPTY,
				left: left + (deltas?.x[ 0 ] ?? 0),
				right: right + (deltas?.x[ 1 ] ?? 0)
			};
		}

		const [ start ] = this.range(glyph);

		if (header.contours >= 0) {
			let points = readSimple(this.glyf, start, header.contours);

			const deltas = this.deltas(
				glyph,
				points.x,
				points.y,
				points.ends,
				left,
				right
			);

			if (deltas) {
				const count = points.x.length;

				points = {
					...points,
					x: points.x.map((v, i) => v + deltas.x[ i ]),
					y: points.y.map((v, i) => v + deltas.y[ i ])
				};
				left += deltas.x[ count ];
				right += deltas.x[ count + 1 ];
			}

			return {
				points,
				left,
				right
			};
		}

		if (path.length >= MAX_DEPTH || path.includes(glyph)) {
			throw new Error(`Composite glyph ${glyph} refers to itself or nests too deeply`);
		}

		let components = readComponents(this.glyf, start);

		// Composite variations move the component offsets, one "point" each.
		const x = components.map(c => (c.offsets ? c.arg1 : 0));
		const y = components.map(c => (c.offsets ? c.arg2 : 0));

		const deltas = this.deltas(
			glyph,
			x,
			y,
			x.map((_, i) => i),
			left,
			right
		);

		if (deltas) {
			components = components.map((c, i) => (c.offsets
				? {
					...c,
					arg1: c.arg1 + deltas.x[ i ],
					arg2: c.arg2 + deltas.y[ i ]
				}
				: c));
			left += deltas.x[ x.length ];
			right += deltas.x[ x.length + 1 ];
		}

		const points = composeComponents(
			components,
			component => this.place(component, [ ...path, glyph ]).points
		);

		return {
			points,
			left,
			right
		};
	}

	/**
	 * Draw a glyph with its origin at the left phantom point, as TrueType
	 * rasterizers do: an `hmtx` bearing that disagrees with `xMin`, or a varied
	 * one, moves the outline.
	 *
	 * @returns The advance given by the phantom points.
	 */
	draw(glyph: number, pen: OutlineBuilder): number {
		const { points, left, right } = this.place(glyph);

		drawPoints(points, -left, pen);

		return right - left;
	}

	/** Variation deltas of the points plus the four phantom points. */
	private deltas(
		glyph: number,
		x: readonly number[],
		y: readonly number[],
		ends: readonly number[],
		left: number,
		right: number
	): PointDeltas | null {
		if (!this.variations) {
			return null;
		}

		return this.variations.deltas(
			glyph,
			[ ...x, left, right, 0, 0 ],
			[ ...y, 0, 0, 0, 0 ],
			ends
		);
	}
}
