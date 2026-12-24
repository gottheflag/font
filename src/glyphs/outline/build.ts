/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Vector } from "@gottheflag/etch";
import type { ResolvedFontOptions } from "../../options.js";
import type { Glyph, TTContour } from "../../types.js";
import { parseSVG } from "../svg/parse.js";
import { layout } from "./layout.js";
import { orient } from "./orient.js";
import { toQuadContour } from "./quad-contour.js";
import { roundContour } from "./round.js";
import type { BuiltGlyph } from "./types.js";

/**
 * Convert an SVG glyph into TrueType outlines.
 *
 * Coordinates are mapped so the viewBox height spans the em square: the viewBox
 * top lands on `ascent`, the bottom on `-descent`, with uniform scaling
 * (non-square viewBoxes keep their aspect ratio and get a proportional advance
 * width).
 *
 * Each SVG element is painted separately in SVG but shares one non-zero fill in
 * a glyph, so every element is oriented independently: TrueType clockwise for
 * filled regions, counter-clockwise for holes (even-odd holes are found by
 * nesting depth).
 *
 * @internal
 */
export function buildGlyph(
	source: Glyph,
	options: ResolvedFontOptions
): BuiltGlyph {
	const parsed = parseSVG(source.svg);
	const warnings = [ ...parsed.warnings ];

	if (!parsed.viewBox) {
		throw new Error(`Glyph "${source.name}": SVG needs a viewBox (or width and height)`);
	}

	const vb = parsed.viewBox;
	const scale = options.height / vb.height;

	const toFont = (p: Vector): Vector => ({
		x: (p.x - vb.x) * scale,
		y: (vb.y + vb.height - p.y) * scale - options.descent
	});

	const contours: TTContour[] = [];

	for (const outline of parsed.outlines) {
		const quads = outline.contours
			.map(contour => toQuadContour(contour, toFont, options.tolerance))
			.filter(contour => contour.length >= 3);

		orient(quads, outline.fillRule);

		for (const contour of quads) {
			const rounded = roundContour(contour);

			if (rounded) {
				contours.push(rounded);
			}
		}
	}

	const glyph = layout(source, contours, vb, scale, options);

	if (contours.length === 0
		&& parsed.outlines.length === 0
		&& warnings.length === 0) {
		warnings.push("glyph has no filled shapes");
	}

	return {
		glyph,
		warnings
	};
}
