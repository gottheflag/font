/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Segment } from "@gottheflag/etch";
import type { OutlineOptions, SVGOptions } from "../options.js";
import { boundsOf } from "../outline/bounds.js";
import { formatNumber, pathData } from "../outline/path-data.js";
import { transformSegments } from "../outline/transform.js";
import type { Bounds } from "../outline/types.js";
import type { GlyphFrame } from "../types.js";

/** Escape text for an XML attribute. */
function attribute(text: string): string {
	return text.replace(/&/g, "&amp;").replace(
		/"/g,
		"&quot;"
	).replace(/</g, "&lt;");
}

/**
 * One glyph of a font: its metrics and outline.
 *
 * @remarks
 * Coordinates are font units with y up, the origin at the left end of the
 * baseline. {@link Glyph.toSegments}, {@link Glyph.toPathData} and {@link
 * Glyph.toSVG} scale and flip them for drawing.
 *
 * @example
 * ```ts
 * const g = font.glyph("A");
 *
 * g.toSVG({ size: 64 });           // a standalone <svg> document
 * Path.from(g.toSegments({ size: 64 }));   // an editable etch path
 * ```
 */
export class Glyph {
	private boundsCache: Bounds | null | undefined;

	constructor(
		/** Index of the glyph inside the font. */
		readonly id: number,
		/** Horizontal advance, font units. */
		readonly advance: number,
		/** Left side bearing from `hmtx`, font units. */
		readonly leftSideBearing: number,
		/**
		 * The outline: absolute `M`, `L`, `Q` (TrueType), `C` (CFF) and `Z`
		 * segments, font units, y up. Shared: don't mutate.
		 */
		readonly segments: readonly Segment[],
		private readonly frame: GlyphFrame
	) {}

	/** Tight bounds of the outline in font units, `null` for blank glyphs. */
	get bounds(): Bounds | null {
		if (this.boundsCache === undefined) {
			this.boundsCache = boundsOf(this.segments);
		}

		return this.boundsCache;
	}

	/** `true` when the glyph draws nothing (a space, for example). */
	get empty(): boolean {
		return this.segments.length === 0;
	}

	/**
	 * The outline scaled and placed, by default in SVG coordinates (y down)
	 * with the origin at `(0, 0)`. Feed it to etch's `Path.from`.
	 */
	toSegments(options: OutlineOptions = {}): Segment[] {
		const scale = (options.size
			?? this.frame.unitsPerEm) / this.frame.unitsPerEm;

		const flip = (options.coordinates ?? "svg") === "svg";

		return transformSegments(
			this.segments,
			scale,
			flip ? -scale : scale,
			options.x ?? 0,
			options.y ?? 0
		);
	}

	/**
	 * The outline as an SVG path `d` attribute; see {@link Glyph.toSegments}.
	 */
	toPathData(options: OutlineOptions = {}): string {
		return pathData(this.toSegments(options), options.precision ?? 2);
	}

	/** A standalone `<svg>` document of the glyph. */
	toSVG(options: SVGOptions = {}): string {
		const size = options.size ?? this.frame.unitsPerEm;
		const scale = size / this.frame.unitsPerEm;
		const precision = options.precision ?? 2;
		const bounds = this.bounds;
		let x = 0;
		let y = this.frame.ascender * scale;
		let width = this.advance * scale;
		let height = (this.frame.ascender - this.frame.descender) * scale;

		if (options.fit === "bounds") {
			x = bounds ? -bounds.xMin * scale : 0;
			y = bounds ? bounds.yMax * scale : 0;
			width = bounds ? (bounds.xMax - bounds.xMin) * scale : 0;
			height = bounds ? (bounds.yMax - bounds.yMin) * scale : 0;
		}

		const number = (v: number) => formatNumber(v, precision);
		const d = this.toPathData({ size, x, y, precision });
		const fill = attribute(options.fill ?? "currentColor");

		return `<svg xmlns="http://www.w3.org/2000/svg" width="${number(width)}" height="${number(height)}" `
			+ `viewBox="0 0 ${number(width)} ${number(height)}">`
			+ (d ? `<path fill="${fill}" d="${d}"/>` : "")
			+ "</svg>";
	}
}
