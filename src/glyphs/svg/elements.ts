/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Contour, Matrix, Warning } from "@gottheflag/etch";
import { convertShape } from "@gottheflag/etch/svg";
import { transformPoint } from "@gottheflag/etch/transform";
import type { EtchElement, ShapeTag } from "./types.js";

export function applyMatrix(contours: Contour[], m: Matrix): Contour[] {
	if (m.a === 1
		&& m.b === 0
		&& m.c === 0
		&& m.d === 1
		&& m.e === 0
		&& m.f === 0) {
		return contours;
	}

	return contours.map(contour => ({
		points: contour.points.map(p => ({
			...transformPoint(m, p),
			onCurve: p.onCurve
		}))
	}));
}

export function pathData(
	element: EtchElement,
	name: string,
	warnings: Warning[]
): string | null {
	if (name === "path") {
		const d = element.attributes.find(a => a.name === "d")?.value.trim();

		return d || null;
	}

	return convertShape(name as ShapeTag, element.attributes, warnings);
}
