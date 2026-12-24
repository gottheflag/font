/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Signature } from "./types.js";

/** Identify the container from its first four bytes. */
export function signatureOf(view: DataView): Signature {
	if (view.byteLength < 4) {
		return "unknown";
	}

	switch (view.getUint32(0)) {
		case 0x00010000:
		case 0x74727565: // "true"
			return "truetype";
		case 0x4F54544F: // "OTTO"
			return "cff";
		case 0x74746366: // "ttcf"
			return "collection";
		case 0x774F4646: // "wOFF"
			return "woff";
		case 0x774F4632: // "wOF2"
			return "woff2";
		default:
			return "unknown";
	}
}
