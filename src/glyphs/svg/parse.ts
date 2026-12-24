/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { SVG, type Warning, Path } from "@gottheflag/etch";
import {
	parseTransform,
	multiplyMatrix,
	identityMatrix
} from "@gottheflag/etch/transform";
import { pathData, applyMatrix } from "./elements.js";
import { localName, properties, isNone, isZero } from "./properties.js";
import type { ParsedSVG, ElementOutline, EtchElement, State } from "./types.js";
import { readViewBox } from "./viewbox.js";

/** Containers whose content is never painted directly. */
const NON_RENDERED = new Set([
	"defs", "clippath", "mask", "symbol", "pattern", "marker", "title", "desc", "metadata",
	"style", "script", "lineargradient", "radialgradient", "filter", "foreignobject"
]);

const SHAPES = new Set([
	"rect",
	"circle",
	"ellipse",
	"polygon",
	"polyline",
	"line"
]);

/**
 * Parse an SVG document into filled outlines, one per painted element.
 *
 * Honors `transform`, `fill="none"`, `fill-rule`, `display`, `visibility`,
 * `fill-opacity`/`opacity` of `0`, and inline `style`. Strokes, `<use>`,
 * `<text>` and `<image>` are not converted; each produces a warning.
 *
 * @internal
 */
export function parseSVG(content: string): ParsedSVG {
	const warnings: string[] = [];
	const outlines: ElementOutline[] = [];
	const unsupported = new Set<string>();
	let strokeOnly = 0;

	const tree = SVG.parse(content).tree;

	const root = tree.children.find(
		(node): node is EtchElement => node.type === "element"
			&& localName(node.name) === "svg"
	);

	if (!root) {
		return {
			viewBox: null,
			outlines,
			warnings: [ "no <svg> root element" ]
		};
	}

	const viewBox = readViewBox(root, warnings);

	const visit = (
		element: EtchElement,
		parent: State,
		isRoot: boolean
	): void => {
		const name = localName(element.name);

		if (NON_RENDERED.has(name)) {
			return;
		}

		const props = properties(element);

		if (props.get("display") === "none") {
			return;
		}

		const state: State = { ...parent };

		const transform = props.get("transform");

		if (transform && !isRoot) {
			const issues: Warning[] = [];
			const m = parseTransform(transform, issues);

			if (issues.length === 0) {
				state.matrix = multiplyMatrix(parent.matrix, m);
			} else {
				warnings.push(`ignored malformed transform "${transform}"`);
			}
		}

		const fill = props.get("fill");

		if (fill != null && fill !== "inherit") {
			state.fill = !isNone(fill);
		}

		if (isZero(props.get("fill-opacity")) || isZero(props.get("opacity"))) {
			state.fill = false;
		}

		const stroke = props.get("stroke");

		if (stroke != null && stroke !== "inherit") {
			state.stroke = !isNone(stroke);
		}

		const rule = props.get("fill-rule");

		if (rule === "evenodd" || rule === "nonzero") {
			state.fillRule = rule;
		}

		const visibility = props.get("visibility");

		if (visibility === "hidden" || visibility === "collapse") {
			state.visible = false;
		} else if (visibility === "visible") {
			state.visible = true;
		}

		if (name === "path" || SHAPES.has(name)) {
			if (!state.visible) {
				return;
			}

			if (!state.fill) {
				if (state.stroke) {
					strokeOnly++;
				}

				return;
			}

			// A filled line encloses no area.
			if (name === "line") {
				return;
			}

			const etchWarnings: Warning[] = [];
			const d = pathData(element, name, etchWarnings);

			if (!d) {
				return;
			}

			try {
				const path = Path.parse(d);
				const contours = path.contours.filter(contour => contour.points.length > 0);

				etchWarnings.push(...path.warnings);

				if (contours.length > 0) {
					outlines.push({
						contours: applyMatrix(contours, state.matrix),
						fillRule: state.fillRule
					});
				}
			} catch (error) {
				warnings.push(`skipped malformed <${name}>: ${(error as Error).message}`);
			}

			for (const w of etchWarnings) {
				warnings.push(`<${name}>: ${w.code}`);
			}

			return;
		}

		if (name === "use"
			|| name === "text"
			|| name === "image"
			|| name === "switch") {
			unsupported.add(name);

			return;
		}

		for (const child of element.children) {
			if (child.type === "element") {
				visit(child, state, false);
			}
		}
	};

	visit(
		root,
		{
			matrix: identityMatrix(),
			fill: true,
			fillRule: "nonzero",
			stroke: false,
			visible: true
		},
		true
	);

	if (strokeOnly > 0) {
		warnings.push(`${strokeOnly} stroke-only element(s) skipped; convert strokes to filled outlines first`);
	}

	for (const name of unsupported) {
		warnings.push(`<${name}> elements are not supported and were skipped`);
	}

	return {
		viewBox,
		outlines,
		warnings
	};
}
