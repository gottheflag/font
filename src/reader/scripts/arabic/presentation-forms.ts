/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ARABIC_FORMS } from "./data.js";

let arabicForms: Map<number, number[]> | null = null;

/**
 * The presentation form (U+FB50–U+FEFC) of an Arabic letter: `form` 0 isolated,
 * 1 final, 2 initial, 3 medial; 0 when Unicode has none.
 */
export function arabicForm(code: number, form: number): number {
	if (!arabicForms) {
		arabicForms = new Map();

		let base = 0;

		for (const entry of ARABIC_FORMS.split(",")) {
			const [ delta, first, count, initial ] = entry.split(".").map(part => Number.parseInt(
				part,
				16
			));

			const forms = Array.from({ length: count }, (_, i) => first + i);

			base += delta;

			if (initial) {
				forms.push(initial, initial + 1);
			}

			arabicForms.set(base, forms);
		}
	}

	return arabicForms.get(code)?.[ form ] ?? 0;
}
