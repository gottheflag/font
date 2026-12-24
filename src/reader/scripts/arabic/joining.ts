/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { joiningType } from "./joining-type.js";
import type { JoiningType } from "./types.js";

/** Positional features, in the order the Arabic shaper applies them. */
export const ARABIC_FEATURES = [
	"isol",
	"fina",
	"fin2",
	"fin3",
	"medi",
	"med2",
	"init"
] as const;

/** Scripts shaped with the Arabic model (joining scripts). */
export const JOINING_SCRIPTS = new Set([ "arab", "syrc", "nko ", "mand" ]);

const NONE = -1;
const ISOL = 0;
const FINA = 1;
const FIN2 = 2;
const FIN3 = 3;
const MEDI = 4;
const MED2 = 5;
const INIT = 6;

/** Columns of the state table by joining type (C joins like D). */
const COLUMN: Record<Exclude<JoiningType, "T">, number> = {
	U: 0,
	L: 1,
	R: 2,
	D: 3,
	C: 3
};

/**
 * HarfBuzz's joining state machine: `[ previous action, current action, next
 * state ]` per state and column (U, L, R, D, Alaph, Dalath-Rish).
 */
const STATES: readonly (readonly (readonly [ number, number, number ])[])[] = [
	[
		[ NONE, NONE, 0 ],
		[ NONE, ISOL, 2 ],
		[ NONE, ISOL, 1 ],
		[ NONE, ISOL, 2 ],
		[ NONE, ISOL, 1 ],
		[ NONE, ISOL, 6 ]
	],
	[
		[ NONE, NONE, 0 ],
		[ NONE, ISOL, 2 ],
		[ NONE, ISOL, 1 ],
		[ NONE, ISOL, 2 ],
		[ NONE, FIN2, 5 ],
		[ NONE, ISOL, 6 ]
	],
	[
		[ NONE, NONE, 0 ],
		[ NONE, ISOL, 2 ],
		[ INIT, FINA, 1 ],
		[ INIT, FINA, 3 ],
		[ INIT, FINA, 4 ],
		[ INIT, FINA, 6 ]
	],
	[
		[ NONE, NONE, 0 ],
		[ NONE, ISOL, 2 ],
		[ MEDI, FINA, 1 ],
		[ MEDI, FINA, 3 ],
		[ MEDI, FINA, 4 ],
		[ MEDI, FINA, 6 ]
	],
	[
		[ NONE, NONE, 0 ],
		[ NONE, ISOL, 2 ],
		[ MED2, ISOL, 1 ],
		[ MED2, ISOL, 2 ],
		[ MED2, FIN2, 5 ],
		[ MED2, ISOL, 6 ]
	],
	[
		[ NONE, NONE, 0 ],
		[ NONE, ISOL, 2 ],
		[ ISOL, ISOL, 1 ],
		[ ISOL, ISOL, 2 ],
		[ ISOL, FIN2, 5 ],
		[ ISOL, ISOL, 6 ]
	],
	[
		[ NONE, NONE, 0 ],
		[ NONE, ISOL, 2 ],
		[ NONE, ISOL, 1 ],
		[ NONE, ISOL, 2 ],
		[ NONE, FIN3, 5 ],
		[ NONE, ISOL, 6 ]
	]
];

/**
 * The positional form of each character of a run: an index into {@link
 * ARABIC_FEATURES}, or -1 for none. Transparent characters (marks) are skipped,
 * so a letter joins across its marks.
 *
 * @see {@link
 * https://www.unicode.org/versions/latest/core-spec/chapter-9/#G7462 | Arabic
 * cursive joining}
 */
export function joiningForms(codes: readonly number[]): number[] {
	const forms: number[] = codes.map(() => NONE);
	let previous = -1;
	let state = 0;

	codes.forEach((code, i) => {
		const type = joiningType(code);

		if (type === "T") {
			return;
		}

		const [ previousAction, action, next ] = STATES[ state ][ COLUMN[ type ] ];

		if (previousAction !== NONE && previous >= 0) {
			forms[ previous ] = previousAction;
		}

		forms[ i ] = action;
		previous = i;
		state = next;
	});

	return forms;
}
