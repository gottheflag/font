/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { LayoutContext } from "../types.js";
import { deviceDelta } from "./value.js";

/**
 * An Anchor table's point, with variation deltas.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/gpos#anchor-tables
 * | Anchor tables}
 */
export function readAnchor(
	context: LayoutContext,
	offset: number
): [ number, number ] {
	const { view } = context;
	const format = view.getUint16(offset);
	let x = view.getInt16(offset + 2);
	let y = view.getInt16(offset + 4);

	if (format === 3) {
		const xDevice = view.getUint16(offset + 6);
		const yDevice = view.getUint16(offset + 8);

		x += xDevice ? deviceDelta(context, offset + xDevice) : 0;
		y += yDevice ? deviceDelta(context, offset + yDevice) : 0;
	}

	return [ x, y ];
}
