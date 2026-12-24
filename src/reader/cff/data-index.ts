/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { DataIndex } from "./types.js";

/** Read an offset of `size` bytes. */
function offsetAt(view: DataView, at: number, size: number): number {
	let value = 0;

	for (let i = 0; i < size; i++) {
		value = value * 256 + view.getUint8(at + i);
	}

	return value;
}

/**
 * Read the INDEX at `offset`. Entries are located on demand, so a 65 000 glyph
 * CharStrings INDEX costs nothing to open.
 *
 * @param wide - CFF2 INDEXes count with 32 bits instead of 16.
 *
 * @see {@link
 * https://adobe-type-tools.github.io/font-tech-notes/pdfs/5176.CFF.pdf
 * | CFF specification, INDEX Data}
 */
export function readIndex(
	view: DataView,
	offset: number,
	wide = false
): DataIndex {
	const count = wide ? view.getUint32(offset) : view.getUint16(offset);
	const header = wide ? 4 : 2;

	if (count === 0) {
		return {
			count,
			end: offset + header,
			range: () => [ 0, 0 ]
		};
	}

	const size = view.getUint8(offset + header);
	const offsets = offset + header + 1;
	const base = offsets + (count + 1) * size - 1;
	const end = base + offsetAt(view, offsets + count * size, size);

	return {
		count,
		end,
		range(i: number): [ number, number ] {
			if (i < 0 || i >= count) {
				return [ 0, 0 ];
			}

			return [
				base + offsetAt(view, offsets + i * size, size),
				base + offsetAt(view, offsets + (i + 1) * size, size)
			];
		}
	};
}
