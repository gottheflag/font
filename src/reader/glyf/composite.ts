/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Component, ComponentResolver, Points } from "./types.js";

const ARG_1_AND_2_ARE_WORDS = 0x0001;
const ARGS_ARE_XY_VALUES = 0x0002;
const WE_HAVE_A_SCALE = 0x0008;
const MORE_COMPONENTS = 0x0020;
const WE_HAVE_AN_X_AND_Y_SCALE = 0x0040;
const WE_HAVE_A_TWO_BY_TWO = 0x0080;
const SCALED_COMPONENT_OFFSET = 0x0800;
const UNSCALED_COMPONENT_OFFSET = 0x1000;

/** Most points a composite may expand to; stops damaged, exploding nests. */
const MAX_POINTS = 1_000_000;

/**
 * The component records of a composite glyph whose data starts at `offset`.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/glyf#composite-glyph-description
 * | Composite glyph description}
 */
export function readComponents(view: DataView, offset: number): Component[] {
	const components: Component[] = [];
	let at = offset + 10;
	let flags: number;

	do {
		flags = view.getUint16(at);

		const glyph = view.getUint16(at + 2);
		const offsets = (flags & ARGS_ARE_XY_VALUES) !== 0;
		let arg1: number;
		let arg2: number;

		at += 4;

		if (flags & ARG_1_AND_2_ARE_WORDS) {
			arg1 = offsets ? view.getInt16(at) : view.getUint16(at);
			arg2 = offsets ? view.getInt16(at + 2) : view.getUint16(at + 2);
			at += 4;
		} else {
			arg1 = offsets ? view.getInt8(at) : view.getUint8(at);
			arg2 = offsets ? view.getInt8(at + 1) : view.getUint8(at + 1);
			at += 2;
		}

		let xx = 1;
		let xy = 0;
		let yx = 0;
		let yy = 1;

		if (flags & WE_HAVE_A_SCALE) {
			xx = yy = view.getInt16(at) / 16384;
			at += 2;
		} else if (flags & WE_HAVE_AN_X_AND_Y_SCALE) {
			xx = view.getInt16(at) / 16384;
			yy = view.getInt16(at + 2) / 16384;
			at += 4;
		} else if (flags & WE_HAVE_A_TWO_BY_TWO) {
			xx = view.getInt16(at) / 16384;
			xy = view.getInt16(at + 2) / 16384;
			yx = view.getInt16(at + 4) / 16384;
			yy = view.getInt16(at + 6) / 16384;
			at += 8;
		}

		components.push({ glyph, flags, arg1, arg2, offsets, xx, xy, yx, yy });
	} while (flags & MORE_COMPONENTS);

	return components;
}

/**
 * Points of a composite glyph: each component transformed and appended.
 *
 * @remarks
 * Components placed by point matching are aligned on the points composed so
 * far. Offsets are scaled only when `SCALED_COMPONENT_OFFSET` is set, the
 * OpenType default.
 */
export function composeComponents(
	components: readonly Component[],
	resolve: ComponentResolver
): Points {
	const result: Points = {
		x: [],
		y: [],
		on: [],
		ends: []
	};

	for (const { glyph, flags, arg1, arg2, offsets, xx, xy, yx, yy } of components) {
		const component = resolve(glyph);
		const x: number[] = [];
		const y: number[] = [];

		for (let i = 0; i < component.x.length; i++) {
			x.push(xx * component.x[ i ] + yx * component.y[ i ]);
			y.push(xy * component.x[ i ] + yy * component.y[ i ]);
		}

		let dx: number;
		let dy: number;

		if (offsets) {
			dx = arg1;
			dy = arg2;

			if ((flags & SCALED_COMPONENT_OFFSET)
				&& !(flags & UNSCALED_COMPONENT_OFFSET)) {
				dx = xx * arg1 + yx * arg2;
				dy = xy * arg1 + yy * arg2;
			}
		} else {
			if (arg1 >= result.x.length || arg2 >= x.length) {
				throw new Error(`Composite glyph matches a point that doesn't exist (${arg1}, ${arg2})`);
			}

			dx = result.x[ arg1 ] - x[ arg2 ];
			dy = result.y[ arg1 ] - y[ arg2 ];
		}

		const base = result.x.length;

		if (base + x.length > MAX_POINTS) {
			throw new Error("Composite glyph expands to too many points");
		}

		for (let i = 0; i < x.length; i++) {
			result.x.push(x[ i ] + dx);
			result.y.push(y[ i ] + dy);
			result.on.push(component.on[ i ]);
		}

		for (const end of component.ends) {
			result.ends.push(base + end);
		}
	}

	return result;
}
