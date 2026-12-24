/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { tagAt } from "../binary/view.js";
import type { AxisRecord, InstanceRecord } from "./types.js";

/** `VariationAxisRecord.flags` bit: hide the axis from users. */
const HIDDEN_AXIS = 0x0001;

/**
 * Axes and named instances of a variable font.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/fvar
 * | fvar}
 */
export function readFvar(
	view: DataView
): { axes: AxisRecord[]; instances: InstanceRecord[] } {
	const axesOffset = view.getUint16(4);
	const axisCount = view.getUint16(8);
	const axisSize = view.getUint16(10);
	const instanceCount = view.getUint16(12);
	const instanceSize = view.getUint16(14);
	const axes: AxisRecord[] = [];
	const instances: InstanceRecord[] = [];

	for (let i = 0; i < axisCount; i++) {
		const at = axesOffset + i * axisSize;

		axes.push({
			tag: tagAt(view, at),
			min: view.getInt32(at + 4) / 65536,
			default: view.getInt32(at + 8) / 65536,
			max: view.getInt32(at + 12) / 65536,
			hidden: (view.getUint16(at + 16) & HIDDEN_AXIS) !== 0,
			nameID: view.getUint16(at + 18)
		});
	}

	const first = axesOffset + axisCount * axisSize;

	for (let i = 0; i < instanceCount; i++) {
		const at = first + i * instanceSize;

		if (at + instanceSize > view.byteLength) {
			break;
		}

		const coordinates: number[] = [];

		for (let a = 0; a < axisCount; a++) {
			coordinates.push(view.getInt32(at + 4 + a * 4) / 65536);
		}

		instances.push({
			nameID: view.getUint16(at),
			postScriptNameID: instanceSize >= axisCount * 4 + 6
				? view.getUint16(at + 4 + axisCount * 4)
				: null,
			coordinates
		});
	}

	return {
		axes,
		instances
	};
}
