/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { tagAt } from "../binary/view.js";
import { ItemVariationStore } from "./item-variation-store.js";
import type { Coordinates } from "./types.js";

/**
 * Deltas of font-wide metrics from `MVAR`, by value tag (`hasc`, `cpht`, …), at
 * a location.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/mvar
 * | MVAR}
 */
export function metricDeltas(
	view: DataView,
	coordinates: Coordinates
): Map<string, number> {
	const recordSize = view.getUint16(6);
	const count = view.getUint16(8);
	const storeOffset = view.getUint16(10);
	const deltas = new Map<string, number>();

	if (storeOffset === 0) {
		return deltas;
	}

	const store = new ItemVariationStore(view, storeOffset, coordinates);

	for (let i = 0; i < count; i++) {
		const at = 12 + i * recordSize;

		deltas.set(
			tagAt(view, at),
			store.delta(view.getUint16(at + 4), view.getUint16(at + 6))
		);
	}

	return deltas;
}
