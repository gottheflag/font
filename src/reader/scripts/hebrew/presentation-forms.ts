/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { HEBREW_FORMS } from "./data.js";

let hebrewForms: Map<number, number> | null = null;

/** The Hebrew presentation form of `base` + `mark`, or 0. */
export function hebrewForm(base: number, mark: number): number {
	if (!hebrewForms) {
		hebrewForms = new Map();

		for (const entry of HEBREW_FORMS.split(",")) {
			const [ a, b, composed ] = entry.split(".").map(part => Number.parseInt(
				part,
				16
			));

			hebrewForms.set(a * 0x10000 + b, composed);
		}
	}

	return hebrewForms.get(base * 0x10000 + mark) ?? 0;
}
