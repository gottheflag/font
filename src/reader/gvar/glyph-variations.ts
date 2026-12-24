/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Cursor } from "../binary/cursor.js";
import { regionScalar } from "../variation/scalar.js";
import type { Coordinates } from "../variation/types.js";
import { interpolateUntouched } from "./iup.js";
import { readPackedDeltas, readPackedPoints } from "./packed.js";
import type { PointDeltas } from "./types.js";

const SHARED_POINT_NUMBERS = 0x8000;
const COUNT_MASK = 0x0FFF;

const EMBEDDED_PEAK_TUPLE = 0x8000;
const INTERMEDIATE_REGION = 0x4000;
const PRIVATE_POINT_NUMBERS = 0x2000;
const TUPLE_INDEX_MASK = 0x0FFF;

/** Read `count` 2.14 values. */
function tuple(cursor: Cursor, count: number): number[] {
	return Array.from({ length: count }, () => cursor.f2dot14());
}

/**
 * TrueType glyph variations (`gvar`) at one location.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/gvar
 * | gvar}
 */
export class GlyphVariations {
	private readonly axisCount: number;
	private readonly sharedTuples: number;
	private readonly glyphCount: number;
	private readonly longOffsets: boolean;
	private readonly dataStart: number;

	constructor(
		private readonly view: DataView,
		private readonly coordinates: Coordinates
	) {
		this.axisCount = view.getUint16(4);
		this.sharedTuples = view.getUint32(8);
		this.glyphCount = view.getUint16(12);
		this.longOffsets = (view.getUint16(14) & 1) !== 0;
		this.dataStart = view.getUint32(16);
	}

	/**
	 * Deltas for every point of a glyph (contour points or component offsets,
	 * then the four phantom points), or `null` when the glyph doesn't vary
	 * here.
	 *
	 * @param x - Original x of every point, phantom points included.
	 * @param y - Original y of every point.
	 * @param ends - Last point of each contour, for inferring deltas of
	 * points a variation leaves out. Phantom points belong to no contour.
	 */
	deltas(
		glyph: number,
		x: readonly number[],
		y: readonly number[],
		ends: readonly number[]
	): PointDeltas | null {
		if (glyph >= this.glyphCount || this.coordinates.every(c => c === 0)) {
			return null;
		}

		const { view } = this;

		const offsetAt = (i: number) => (this.longOffsets
			? view.getUint32(20 + i * 4)
			: view.getUint16(20 + i * 2) * 2);

		const start = this.dataStart + offsetAt(glyph);
		const end = this.dataStart + offsetAt(glyph + 1);

		if (end <= start || end > view.byteLength) {
			return null;
		}

		const header = new Cursor(view, start);
		const countField = header.u16();
		const count = countField & COUNT_MASK;
		const data = new Cursor(view, start + header.u16());

		const shared = countField & SHARED_POINT_NUMBERS
			? readPackedPoints(data)
			: null;

		const pointCount = x.length;

		const result: PointDeltas = {
			x: new Array(pointCount).fill(0),
			y: new Array(pointCount).fill(0)
		};

		let varied = false;

		for (let t = 0; t < count; t++) {
			const size = header.u16();
			const index = header.u16();
			let peak: number[];

			if (index & EMBEDDED_PEAK_TUPLE) {
				peak = tuple(header, this.axisCount);
			} else {
				peak = tuple(
					new Cursor(
						view,
						this.sharedTuples + (index & TUPLE_INDEX_MASK) * this.axisCount * 2
					),
					this.axisCount
				);
			}

			let startTuple = peak.map(p => Math.min(0, p));
			let endTuple = peak.map(p => Math.max(0, p));

			if (index & INTERMEDIATE_REGION) {
				startTuple = tuple(header, this.axisCount);
				endTuple = tuple(header, this.axisCount);
			}

			const next = data.offset + size;

			const scalar = regionScalar(
				this.coordinates,
				{ start: startTuple, peak, end: endTuple }
			);

			if (scalar === 0) {
				data.offset = next;
				continue;
			}

			const points = index & PRIVATE_POINT_NUMBERS
				? readPackedPoints(data)
				: shared;

			const total = points ? points.length : pointCount;
			const dx = readPackedDeltas(data, total);
			const dy = readPackedDeltas(data, total);

			data.offset = next;
			varied = true;

			if (!points) {
				for (let i = 0; i < pointCount; i++) {
					result.x[ i ] += dx[ i ] * scalar;
					result.y[ i ] += dy[ i ] * scalar;
				}

				continue;
			}

			const tx: number[] = new Array(pointCount).fill(0);
			const ty: number[] = new Array(pointCount).fill(0);
			const touched: boolean[] = new Array(pointCount).fill(false);

			points.forEach((point, i) => {
				if (point < pointCount) {
					tx[ point ] = dx[ i ];
					ty[ point ] = dy[ i ];
					touched[ point ] = true;
				}
			});

			interpolateUntouched(x, y, ends, touched, tx, ty);

			for (let i = 0; i < pointCount; i++) {
				result.x[ i ] += tx[ i ] * scalar;
				result.y[ i ] += ty[ i ] * scalar;
			}
		}

		return varied ? result : null;
	}
}
