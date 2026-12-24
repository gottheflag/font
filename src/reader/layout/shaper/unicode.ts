/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Scripts by code point range, as `[ first, last, OpenType tag ]`. Ranges not
 * listed (punctuation, digits, symbols, marks) are Common: they take the script
 * of the text around them.
 */
const SCRIPTS: readonly (readonly [ number, number, string ])[] = [
	[ 0x0041, 0x005A, "latn" ], [ 0x0061, 0x007A, "latn" ], [ 0x00AA, 0x00AA, "latn" ],
	[ 0x00BA, 0x00BA, "latn" ], [ 0x00C0, 0x00D6, "latn" ], [ 0x00D8, 0x00F6, "latn" ],
	[ 0x00F8, 0x02AF, "latn" ], [ 0x1D00, 0x1D25, "latn" ], [ 0x1E00, 0x1EFF, "latn" ],
	[ 0x2C60, 0x2C7F, "latn" ], [ 0xA722, 0xA7FF, "latn" ], [ 0xAB30, 0xAB64, "latn" ],
	[ 0xFB00, 0xFB06, "latn" ], [ 0xFF21, 0xFF3A, "latn" ], [ 0xFF41, 0xFF5A, "latn" ],
	[ 0x0370, 0x0373, "grek" ], [ 0x0376, 0x037D, "grek" ], [ 0x037F, 0x037F, "grek" ],
	[ 0x0384, 0x0384, "grek" ], [ 0x0386, 0x0386, "grek" ], [ 0x0388, 0x03E1, "grek" ],
	[ 0x03F0, 0x03FF, "grek" ], [ 0x1F00, 0x1FFE, "grek" ],
	[ 0x0400, 0x0484, "cyrl" ], [ 0x0487, 0x052F, "cyrl" ], [ 0x1C80, 0x1C88, "cyrl" ],
	[ 0x2DE0, 0x2DFF, "cyrl" ], [ 0xA640, 0xA69F, "cyrl" ],
	[ 0x0531, 0x058F, "armn" ],
	[ 0x0591, 0x05FF, "hebr" ], [ 0xFB1D, 0xFB4F, "hebr" ],
	[ 0x0600, 0x060B, "arab" ], [ 0x060D, 0x061A, "arab" ], [ 0x061C, 0x061E, "arab" ],
	[ 0x0620, 0x063F, "arab" ], [ 0x0641, 0x064A, "arab" ], [ 0x0656, 0x066F, "arab" ],
	[ 0x0671, 0x06DC, "arab" ], [ 0x06DE, 0x06FF, "arab" ], [ 0x0750, 0x077F, "arab" ],
	[ 0x0870, 0x08FF, "arab" ], [ 0xFB50, 0xFDFF, "arab" ], [ 0xFE70, 0xFEFC, "arab" ],
	[ 0x0700, 0x074F, "syrc" ], [ 0x0780, 0x07BF, "thaa" ],
	[ 0x0900, 0x097F, "dev2" ], [ 0x0980, 0x09FF, "bng2" ], [ 0x0A00, 0x0A7F, "gur2" ],
	[ 0x0A80, 0x0AFF, "gjr2" ], [ 0x0B80, 0x0BFF, "tml2" ], [ 0x0E00, 0x0E7F, "thai" ],
	[ 0x10A0, 0x10FF, "geor" ], [ 0x3040, 0x309F, "kana" ], [ 0x30A0, 0x30FF, "kana" ],
	[ 0x3400, 0x4DBF, "hani" ], [ 0x4E00, 0x9FFF, "hani" ], [ 0xAC00, 0xD7AF, "hang" ],
	[ 0x1100, 0x11FF, "hang" ], [ 0x3130, 0x318F, "hang" ], [ 0xA960, 0xA97F, "hang" ],
	[ 0xD7B0, 0xD7FF, "hang" ]
];

/**
 * Nonspacing marks (Unicode category Mn) of the common blocks, as `[ first,
 * last ]`. Used to class glyphs when a font has no GDEF.
 */
const MARKS: readonly (readonly [ number, number ])[] = [
	[ 0x0300, 0x036F ], [ 0x0483, 0x0489 ], [ 0x0591, 0x05BD ], [ 0x05BF, 0x05BF ],
	[ 0x05C1, 0x05C2 ], [ 0x05C4, 0x05C5 ], [ 0x05C7, 0x05C7 ], [ 0x0610, 0x061A ],
	[ 0x064B, 0x065F ], [ 0x0670, 0x0670 ], [ 0x06D6, 0x06DC ], [ 0x06DF, 0x06E4 ],
	[ 0x06E7, 0x06E8 ], [ 0x06EA, 0x06ED ], [ 0x0711, 0x0711 ], [ 0x0730, 0x074A ],
	[ 0x0898, 0x089F ], [ 0x08CA, 0x08E1 ], [ 0x08E3, 0x0902 ], [ 0x093A, 0x093A ],
	[ 0x093C, 0x093C ], [ 0x0941, 0x0948 ], [ 0x094D, 0x094D ], [ 0x0951, 0x0957 ],
	[ 0x0E31, 0x0E31 ], [ 0x0E34, 0x0E3A ], [ 0x0E47, 0x0E4E ], [ 0x1AB0, 0x1AFF ],
	[ 0x1DC0, 0x1DFF ], [ 0x20D0, 0x20F0 ], [ 0x2DE0, 0x2DFF ], [ 0xFE00, 0xFE0F ],
	[ 0xFE20, 0xFE2F ]
];

/** Default ignorable code points that render as nothing. */
const IGNORABLE: readonly (readonly [ number, number ])[] = [
	[ 0x00AD, 0x00AD ], [ 0x034F, 0x034F ], [ 0x061C, 0x061C ], [ 0x115F, 0x1160 ],
	[ 0x17B4, 0x17B5 ], [ 0x180B, 0x180F ], [ 0x200B, 0x200F ], [ 0x202A, 0x202E ],
	[ 0x2060, 0x206F ], [ 0x3164, 0x3164 ], [ 0xFE00, 0xFE0F ], [ 0xFEFF, 0xFEFF ],
	[ 0xFFA0, 0xFFA0 ], [ 0xFFF0, 0xFFF8 ], [ 0xE0000, 0xE0FFF ]
];

/** Whether `code` falls in one of the sorted ranges. */
function inRanges(
	ranges: readonly (readonly [ number, number, ...unknown[] ])[],
	code: number
): number {
	let low = 0;
	let high = ranges.length - 1;

	while (low <= high) {
		const middle = (low + high) >> 1;

		if (ranges[ middle ][ 1 ] < code) {
			low = middle + 1;
		} else if (ranges[ middle ][ 0 ] > code) {
			high = middle - 1;
		} else {
			return middle;
		}
	}

	return -1;
}

const SORTED_SCRIPTS = [ ...SCRIPTS ].sort((a, b) => a[ 0 ] - b[ 0 ]);

/** OpenType script tag of a code point, or `null` for Common characters. */
export function scriptOf(code: number): string | null {
	const index = inRanges(SORTED_SCRIPTS, code);

	return index < 0 ? null : SORTED_SCRIPTS[ index ][ 2 ];
}

/** Whether the code point is a nonspacing mark. */
export function isMark(code: number): boolean {
	return inRanges(MARKS, code) >= 0;
}

/** Whether the code point is default ignorable (invisible). */
export function isIgnorable(code: number): boolean {
	return inRanges(IGNORABLE, code) >= 0;
}
