/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { HheaTable } from "./types.js";

/**
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/hhea
 * | hhea}
 */
export function readHhea(view: DataView): HheaTable {
	return {
		ascender: view.getInt16(4),
		descender: view.getInt16(6),
		lineGap: view.getInt16(8),
		numberOfHMetrics: view.getUint16(34)
	};
}
