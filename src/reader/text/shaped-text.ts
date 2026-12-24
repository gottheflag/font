/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Segment } from "@gottheflag/etch";
import { formatNumber, pathData } from "../outline/path-data.js";
import type { PositionedGlyph } from "../types.js";
import type { TextFrame } from "./types.js";

/** Escape text for an XML attribute. */
function attribute(text: string): string {
	return text.replace(/&/g, "&amp;").replace(
		/"/g,
		"&quot;"
	).replace(/</g, "&lt;");
}

/**
 * Text shaped and laid out by `FontFile.text`: positioned glyphs and their
 * combined outline.
 *
 * @example
 * ```ts
 * const text = font.text("Hello => world", { size: 32 });
 *
 * text.width;          // advance of the longest line
 * text.glyphs;         // [{ glyph, cluster, line, x, y, advance }, …]
 * text.toSVG();        // the whole text as one <svg>
 * Path.from(text.toSegments());   // one editable etch path
 * ```
 */
export class ShapedText {
	constructor(
		/** Glyphs in drawing order (left to right on each line). */
		readonly glyphs: readonly PositionedGlyph[],
		/** Advance of the longest line, output units. */
		readonly width: number,
		private readonly frame: TextFrame
	) {}

	/** Number of lines. */
	/**
	 * Scripts in the text that need a script plugin the shaper doesn't have,
	 * such as `[ "arab" ]` for Arabic with no `arabic` plugin: that text is
	 * drawn, but unjoined and in logical order. Empty when everything was
	 * shaped.
	 */
	get unshaped(): readonly string[] {
		return this.frame.unshaped;
	}

	get lines(): number {
		return this.frame.lines;
	}

	/** Distance between baselines, output units. */
	get lineHeight(): number {
		return this.frame.lineHeight;
	}

	/** The outline of every glyph, placed, as absolute segments. */
	toSegments(): Segment[] {
		const { size, coordinates } = this.frame;

		return this.glyphs.flatMap(({ glyph, x, y }) => glyph.toSegments({
			size,
			x,
			y,
			coordinates
		}));
	}

	/** Segments in SVG orientation, whatever the coordinates option. */
	private svgSegments(): Segment[] {
		const { size, coordinates, y: originY } = this.frame;

		if (coordinates === "svg") {
			return this.toSegments();
		}

		// Mirror each glyph's baseline around the origin's line.
		return this.glyphs.flatMap(({ glyph, x, y }) => glyph.toSegments({
			size,
			x,
			y: 2 * originY - y
		}));
	}

	/** The outline as an SVG path `d` attribute. */
	toPathData(precision = this.frame.precision): string {
		return pathData(this.toSegments(), precision);
	}

	/**
	 * A standalone `<svg>` document framing every line from the first ascender
	 * to the last descender (always drawn y down).
	 */
	toSVG(options: { fill?: string; precision?: number } = {}): string {
		const { x, y, lines, lineHeight, ascender, descender } = this.frame;
		const precision = options.precision ?? this.frame.precision;
		const number = (v: number) => formatNumber(v, precision);
		const height = ascender - descender + (lines - 1) * lineHeight;
		const top = y - ascender;
		const d = pathData(this.svgSegments(), precision);
		const fill = attribute(options.fill ?? "currentColor");

		return `<svg xmlns="http://www.w3.org/2000/svg" width="${number(this.width)}" height="${number(height)}" `
			+ `viewBox="${number(x)} ${number(top)} ${number(this.width)} ${number(height)}">`
			+ (d ? `<path fill="${fill}" d="${d}"/>` : "")
			+ "</svg>";
	}
}
