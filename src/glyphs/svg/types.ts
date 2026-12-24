/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { SVGElementNode, Contour, Matrix } from "@gottheflag/etch";
import type { convertShape } from "@gottheflag/etch/svg";

export type EtchElement = SVGElementNode;

export type ShapeTag = Parameters<typeof convertShape>[0];

/** Fill rule of a painted element. */
export type FillRule = "nonzero" | "evenodd";

/**
 * The filled outline of one SVG element, in SVG user space (Y-down) after
 * transforms.
 */
export interface ElementOutline {
	contours: Contour[];
	fillRule: FillRule;
}

/** The SVG viewBox (or width/height fallback). */
export interface ViewBox {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Everything the glyph builder needs from an SVG document. */
export interface ParsedSVG {
	viewBox: ViewBox | null;
	outlines: ElementOutline[];
	warnings: string[];
}

/** Paint-related state inherited down the tree. */
export interface State {
	matrix: Matrix;
	fill: boolean;
	fillRule: FillRule;
	stroke: boolean;
	visible: boolean;
}
