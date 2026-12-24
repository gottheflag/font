/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { PostTable } from "./types.js";

/**
 * The fixed header of `post`. Glyph names are read separately, see `glyphName`.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/post
 * | post}
 */
export function readPost(view: DataView): PostTable {
	return {
		version: view.getInt32(0) / 65536,
		italicAngle: view.getInt32(4) / 65536,
		underlinePosition: view.getInt16(8),
		underlineThickness: view.getInt16(10),
		isFixedPitch: view.getUint32(12) !== 0
	};
}
