/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Resolve an extension subtable (GSUB 7, GPOS 9) to the type and offset of the
 * subtable it wraps; other subtables are returned as they are.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/gsub#lookuptype-7-extension-substitution
 * | Extension substitution}
 */
export function resolveExtension(
	view: DataView,
	type: number,
	subtable: number,
	extension: number
): [ number, number ] {
	if (type !== extension) {
		return [ type, subtable ];
	}

	return [
		view.getUint16(subtable + 2),
		subtable + view.getUint32(subtable + 4)
	];
}
