/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { parseViewBoxValue } from "@gottheflag/etch/svg";
import { properties, parseLength } from "./properties.js";
import type { EtchElement, ViewBox } from "./types.js";

export function readViewBox(
	root: EtchElement,
	warnings: string[]
): ViewBox | null {
	const props = properties(root);
	const raw = props.get("viewbox");

	if (raw) {
		const box = parseViewBoxValue(raw);

		if (box && box.width > 0 && box.height > 0) {
			return box;
		}

		warnings.push(`invalid viewBox "${raw}"`);
	}

	const width = parseLength(props.get("width"));
	const height = parseLength(props.get("height"));

	if (width && height && width > 0 && height > 0) {
		return {
			x: 0,
			y: 0,
			width,
			height
		};
	}

	return null;
}
