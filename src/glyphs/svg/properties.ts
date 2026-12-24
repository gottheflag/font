/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { EtchElement } from "./types.js";

export function localName(name: string): string {
	const colon = name.indexOf(":");

	return (colon >= 0 ? name.slice(colon + 1) : name).toLowerCase();
}

/**
 * Presentation attributes merged with inline `style` declarations (style wins).
 */
export function properties(element: EtchElement): Map<string, string> {
	const props = new Map<string, string>();

	for (const attr of element.attributes) {
		props.set(attr.name.toLowerCase(), attr.value.trim());
	}

	const style = props.get("style");

	if (style) {
		for (const declaration of style.split(";")) {
			const colon = declaration.indexOf(":");

			if (colon < 0) {
				continue;
			}

			const key = declaration.slice(0, colon).trim().toLowerCase();

			const value = declaration.slice(colon + 1).replace(
				/!important/i,
				""
			).trim();

			if (key) {
				props.set(key, value);
			}
		}
	}

	return props;
}

export function isNone(paint: string): boolean {
	const value = paint.toLowerCase();

	return value === "none" || value === "transparent";
}

export function isZero(value: string | undefined): boolean {
	if (value == null) {
		return false;
	}

	const n = value.endsWith("%") ? parseFloat(value) / 100 : parseFloat(value);

	return n === 0;
}

export function parseLength(value: string | undefined): number | null {
	if (value == null) {
		return null;
	}

	const match = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(px)?\s*$/i.exec(value);

	return match ? Number(match[ 1 ]) : null;
}
