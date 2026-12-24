/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { MIRROR_PAIRS } from "./data.js";

let mirrors: Map<number, number> | null = null;
const openers = new Set<number>();

/** Decode {@link MIRROR_PAIRS} once, both directions. */
function mirrorTable(): Map<number, number> {
	if (mirrors) {
		return mirrors;
	}

	mirrors = new Map();

	for (const entry of MIRROR_PAIRS.split(",")) {
		const opening = entry.endsWith("!");

		const [ code, distance ] = entry.replace(
			"!",
			""
		).split(".").map(part => Number.parseInt(
			part,
			16
		));

		mirrors.set(code, code + distance);
		mirrors.set(code + distance, code);

		if (opening) {
			openers.add(code);
		}
	}

	return mirrors;
}

/** The mirrored form of a character (`(` → `)`), or -1. */
export function mirrorOf(code: number): number {
	return mirrorTable().get(code) ?? -1;
}

/** For a bracket: 1 opening, -1 closing, 0 not a paired bracket. */
export function bracketType(code: number): number {
	const mirror = mirrorTable().get(code);

	if (mirror === undefined) {
		return 0;
	}

	if (openers.has(code)) {
		return 1;
	}

	return openers.has(mirror) ? -1 : 0;
}
