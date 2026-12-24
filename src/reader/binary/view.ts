/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { FontBytes } from "../types.js";

/** Normalize the input to a `Uint8Array` without copying. */
export function bytesOf(input: FontBytes): Uint8Array {
	return input instanceof Uint8Array ? input : new Uint8Array(input);
}

/** A `DataView` over exactly the bytes of `data`. */
export function viewOf(data: Uint8Array): DataView {
	return new DataView(data.buffer, data.byteOffset, data.byteLength);
}

/** Four-character tag at `offset`. */
export function tagAt(view: DataView, offset: number): string {
	return String.fromCharCode(
		view.getUint8(offset),
		view.getUint8(offset + 1),
		view.getUint8(offset + 2),
		view.getUint8(offset + 3)
	);
}
