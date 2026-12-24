/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { JoiningType } from "./types.js";
import { JOINING_TYPES } from "./data.js";
import { isMark } from "../../layout/shaper/unicode.js";

let joining: string | null = null;

/** Joining type of a code point. */
export function joiningType(code: number): JoiningType {
	if (code >= 0x0600 && code <= 0x08FF) {
		if (!joining) {
			joining = JOINING_TYPES.replace(
				/([URDLCT])([0-9a-f]*)/g,
				(_, type: string, count: string) => type.repeat(count
					? Number.parseInt(count, 16)
					: 1)
			);
		}

		return joining[ code - 0x0600 ] as JoiningType;
	}

	if (code === 0x200D) {
		return "C";
	}

	if (code === 0x200C) {
		return "U";
	}

	if (isMark(code)
		|| (code >= 0x200B && code <= 0x200F)
		|| (code >= 0x2060 && code <= 0x2064)
		|| code === 0xFEFF) {
		return "T";
	}

	return "U";
}
