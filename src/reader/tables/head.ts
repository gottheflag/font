/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { HeadTable } from "./types.js";

/**
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/head
 * | head}
 */
export function readHead(view: DataView): HeadTable {
	return {
		fontRevision: view.getInt32(4) / 65536,
		unitsPerEm: view.getUint16(18),
		xMin: view.getInt16(36),
		yMin: view.getInt16(38),
		xMax: view.getInt16(40),
		yMax: view.getInt16(42),
		macStyle: view.getUint16(44),
		indexToLocFormat: view.getInt16(50)
	};
}
