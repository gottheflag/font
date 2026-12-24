/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { regionScalar } from "./scalar.js";
import type { Coordinates, Region } from "./types.js";

/** `wordDeltaCount` bit: the wide deltas are 32-bit and the rest 16-bit. */
const LONG_WORDS = 0x8000;

/**
 * Deltas shared by `HVAR`, `MVAR` and `CFF2`, evaluated at one location.
 *
 * @remarks
 * Region scalars are computed once per store; each delta then costs a row read
 * and a dot product.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/otvarcommonformats#item-variation-store
 * | Item variation store}
 */
export class ItemVariationStore {
	private scalars: number[] | null = null;

	/**
	 * @param offset - Where the store starts inside `view`.
	 */
	constructor(
		private readonly view: DataView,
		private readonly offset: number,
		private readonly coordinates: Coordinates
	) {}

	/** Number of item variation data subtables. */
	get dataCount(): number {
		return this.view.getUint16(this.offset + 6);
	}

	/** The blended delta of item `inner` in data subtable `outer`. */
	delta(outer: number, inner: number): number {
		const data = this.data(outer);

		if (data < 0) {
			return 0;
		}

		const { view } = this;
		const itemCount = view.getUint16(data);
		const wordField = view.getUint16(data + 2);
		const regionCount = view.getUint16(data + 4);

		if (inner >= itemCount) {
			return 0;
		}

		const long = (wordField & LONG_WORDS) !== 0;
		const words = wordField & 0x7FFF;
		const wide = long ? 4 : 2;
		const narrow = long ? 2 : 1;
		const rowSize = words * wide + (regionCount - words) * narrow;
		const regions = this.regionScalars();
		let at = data + 6 + regionCount * 2 + inner * rowSize;
		let sum = 0;

		for (let r = 0; r < regionCount; r++) {
			const scalar = regions[ view.getUint16(data + 6 + r * 2) ] ?? 0;
			let delta: number;

			if (r < words) {
				delta = long ? view.getInt32(at) : view.getInt16(at);
				at += wide;
			} else {
				delta = long ? view.getInt16(at) : view.getInt8(at);
				at += narrow;
			}

			sum += delta * scalar;
		}

		return sum;
	}

	/** Scalars of the regions an item variation data subtable uses (CFF2). */
	dataScalars(outer: number): number[] {
		const data = this.data(outer);

		if (data < 0) {
			return [];
		}

		const regions = this.regionScalars();
		const count = this.view.getUint16(data + 4);
		const scalars: number[] = [];

		for (let r = 0; r < count; r++) {
			scalars.push(regions[ this.view.getUint16(data + 6 + r * 2) ] ?? 0);
		}

		return scalars;
	}

	/** Offset of item variation data `outer`, or -1. */
	private data(outer: number): number {
		if (outer >= this.dataCount) {
			return -1;
		}

		const offset = this.view.getUint32(this.offset + 8 + outer * 4);

		return offset === 0 ? -1 : this.offset + offset;
	}

	/** The scalar of every region at the location, computed once. */
	private regionScalars(): number[] {
		if (this.scalars) {
			return this.scalars;
		}

		const { view } = this;
		const list = this.offset + view.getUint32(this.offset + 2);
		const axisCount = view.getUint16(list);
		const count = view.getUint16(list + 2);

		this.scalars = [];

		for (let r = 0; r < count; r++) {
			const at = list + 4 + r * axisCount * 6;

			const read = (field: number) => Array.from(
				{ length: axisCount },
				(_, a) => view.getInt16(at + a * 6 + field) / 16384
			);

			const region: Region = {
				start: read(0),
				peak: read(2),
				end: read(4)
			};

			this.scalars.push(regionScalar(this.coordinates, region));
		}

		return this.scalars;
	}
}
