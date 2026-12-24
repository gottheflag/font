/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Standard Encoding as runs of `[ first code, first SID, length ]`: each run
 * maps consecutive codes to consecutive standard strings.
 */
const RUNS: readonly (readonly [ number, number, number ])[] = [
	[ 32, 1, 95 ], [ 161, 96, 15 ], [ 177, 111, 4 ], [ 182, 115, 8 ],
	[ 191, 123, 1 ], [ 193, 124, 8 ], [ 202, 132, 2 ], [ 205, 134, 4 ],
	[ 225, 138, 1 ], [ 227, 139, 1 ], [ 232, 140, 4 ], [ 241, 144, 1 ],
	[ 245, 145, 1 ], [ 248, 146, 4 ]
];

/**
 * SID of the glyph a Standard Encoding code names; 0 for unencoded codes.
 *
 * @see {@link
 * https://adobe-type-tools.github.io/font-tech-notes/pdfs/5176.CFF.pdf
 * | CFF specification, Appendix B}
 */
export function standardEncodingSID(code: number): number {
	for (const [ first, sid, length ] of RUNS) {
		if (code >= first && code < first + length) {
			return sid + code - first;
		}
	}

	return 0;
}
