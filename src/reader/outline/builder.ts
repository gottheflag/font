/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Segment } from "@gottheflag/etch";

/**
 * Collects an outline as absolute `M`, `L`, `Q`, `C` and `Z` segments in font
 * units (y up).
 *
 * @remarks
 * Every contour is closed. Drawing without a `moveTo` starts a contour at the
 * current point, and a contour that never draws anything is dropped, so the
 * result has no empty `M Z` pairs.
 */
export class OutlineBuilder {
	readonly segments: Segment[] = [];

	/** Translation applied to every point (used for `seac` accents). */
	dx = 0;
	dy = 0;

	private x = 0;
	private y = 0;
	private open = false;
	private drawn = false;
	private start = 0;

	moveTo(x: number, y: number): void {
		this.close();
		this.x = x;
		this.y = y;
		this.start = this.segments.length;
		this.segments.push({
			command: "M",
			values: [ x + this.dx, y + this.dy ]
		});
		this.open = true;
		this.drawn = false;
	}

	lineTo(x: number, y: number): void {
		this.begin();
		this.x = x;
		this.y = y;
		this.segments.push({
			command: "L",
			values: [ x + this.dx, y + this.dy ]
		});
		this.drawn = true;
	}

	quadTo(x1: number, y1: number, x: number, y: number): void {
		this.begin();
		this.x = x;
		this.y = y;
		this.segments.push({
			command: "Q",
			values: [ x1 + this.dx, y1 + this.dy, x + this.dx, y + this.dy ]
		});
		this.drawn = true;
	}

	cubicTo(
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		x: number,
		y: number
	): void {
		this.begin();
		this.x = x;
		this.y = y;
		this.segments.push({
			command: "C",
			values: [
				x1 + this.dx, y1 + this.dy,
				x2 + this.dx, y2 + this.dy,
				x + this.dx, y + this.dy
			]
		});
		this.drawn = true;
	}

	/** Close the open contour, or drop it when nothing was drawn. */
	close(): void {
		if (!this.open) {
			return;
		}

		if (this.drawn) {
			this.segments.push({ command: "Z", values: [] });
		} else {
			this.segments.length = this.start;
		}

		this.open = false;
	}

	/** Start a contour at the current point when drawing without `moveTo`. */
	private begin(): void {
		if (!this.open) {
			this.moveTo(this.x, this.y);
		}
	}
}
