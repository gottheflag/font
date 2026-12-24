/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * A point in the normalized design space: one value per `fvar` axis, in axis
 * order, each from -1 to 1 with 0 at the default.
 */
export type Coordinates = readonly number[];

/** The influence area of a variation: start, peak and end per axis. */
export interface Region {
	start: readonly number[];
	peak: readonly number[];
	end: readonly number[];
}

/** One axis as `fvar` stores it, with its name ID. */
export interface AxisRecord {
	tag: string;
	min: number;
	default: number;
	max: number;
	hidden: boolean;
	nameID: number;
}

/** One named instance as `fvar` stores it. */
export interface InstanceRecord {
	nameID: number;
	postScriptNameID: number | null;
	/** User-space value per axis, in axis order. */
	coordinates: number[];
}
