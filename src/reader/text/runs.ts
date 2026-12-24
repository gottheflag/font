/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { scriptOf } from "../layout/shaper/unicode.js";
import type { Run } from "./types.js";

/**
 * Split a line into runs of one script and one bidi level. Characters of no
 * particular script (spaces, digits, punctuation) join the script before them,
 * or after them at the start of the line.
 *
 * @param script - Force one script for the whole line.
 */
export function splitRuns(
	codes: readonly [ number, number ][],
	levels: readonly number[],
	script?: string
): Run[] {
	const scripts: (string | null)[] = codes.map(([ code ]) => script
		?? scriptOf(code));

	let previous: string | null = null;

	for (let i = 0; i < scripts.length; i++) {
		scripts[ i ] ??= previous;
		previous = scripts[ i ];
	}

	const first = scripts.find(s => s !== null) ?? "DFLT";
	const runs: Run[] = [];

	codes.forEach((code, i) => {
		const runScript = scripts[ i ] ?? first;
		const last = runs[ runs.length - 1 ];

		if (last && last.level === levels[ i ] && last.script === runScript) {
			last.codes.push(code);
		} else {
			runs.push({
				codes: [ code ],
				level: levels[ i ],
				script: runScript
			});
		}
	});

	return runs;
}
