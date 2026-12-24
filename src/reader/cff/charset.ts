/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/** Predefined charsets 1 (Expert) and 2 (ExpertSubset) aren't expanded. */
const ISO_ADOBE = 0;

/** Highest SID of the predefined ISOAdobe charset. */
const ISO_ADOBE_LAST = 228;

/**
 * The SID (or CID, in CID-keyed fonts) of every glyph, index = glyph.
 *
 * @see {@link
 * https://adobe-type-tools.github.io/font-tech-notes/pdfs/5176.CFF.pdf
 * | CFF specification, Charsets}
 */
export function readCharset(
	view: DataView,
	offset: number,
	glyphCount: number
): number[] {
	const ids = [ 0 ];

	if (offset === ISO_ADOBE) {
		for (let i = 1; i < glyphCount; i++) {
			ids.push(i <= ISO_ADOBE_LAST ? i : 0);
		}

		return ids;
	}

	if (offset < 3) {
		return ids;
	}

	const format = view.getUint8(offset);
	let at = offset + 1;

	if (format === 0) {
		while (ids.length < glyphCount) {
			ids.push(view.getUint16(at));
			at += 2;
		}

		return ids;
	}

	while (ids.length < glyphCount) {
		const first = view.getUint16(at);

		const left = format === 1
			? view.getUint8(at + 2)
			: view.getUint16(at + 2);

		at += format === 1 ? 3 : 4;

		for (let i = 0; i <= left && ids.length < glyphCount; i++) {
			ids.push(first + i);
		}
	}

	return ids;
}
