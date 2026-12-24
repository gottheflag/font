/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { GlyphVariations } from "../gvar/glyph-variations.js";
import type { SFNT } from "../sfnt/sfnt.js";
import type { Location, NamedInstance, VariationAxis } from "../types.js";
import { readFvar } from "./fvar.js";
import { advanceDelta } from "./hvar.js";
import { ItemVariationStore } from "./item-variation-store.js";
import { metricDeltas } from "./mvar.js";
import { normalize } from "./normalize.js";
import type { AxisRecord, Coordinates, InstanceRecord } from "./types.js";

/**
 * The variation data of a variable font at one location: axes, named instances,
 * normalized coordinates and the delta sources (`gvar`, `HVAR`, `MVAR`).
 */
export class Variation {
	readonly axes: AxisRecord[];
	readonly instances: InstanceRecord[];
	/** User-space value per axis, clamped, in axis order. */
	readonly values: number[];
	readonly coordinates: Coordinates;
	/** The location is the default instance. */
	readonly isDefault: boolean;

	private hvarStore: ItemVariationStore | null | undefined;
	private metricCache: Map<string, number> | undefined;

	/**
	 * @param location - User-space values; missing axes take their default.
	 * @throws When an axis tag isn't in the font.
	 */
	constructor(private readonly sfnt: SFNT, location: Location = {}) {
		const { axes, instances } = readFvar(sfnt.require("fvar"));

		for (const tag of Object.keys(location)) {
			if (!axes.some(axis => axis.tag === tag)) {
				throw new Error(`The font has no "${tag}" axis; it has ${axes.map(a => `"${a.tag}"`).join(", ")}`);
			}
		}

		this.axes = axes;
		this.instances = instances;
		this.values = axes.map(axis => Math.min(
			Math.max(location[ axis.tag ] ?? axis.default, axis.min),
			axis.max
		));
		this.coordinates = normalize(this.values, axes, sfnt.view("avar"));
		this.isDefault = this.coordinates.every(c => c === 0);
	}

	/** Public axis descriptions, names resolved. */
	publicAxes(name: (id: number) => string | null): VariationAxis[] {
		return this.axes.map(axis => ({
			tag: axis.tag,
			name: name(axis.nameID) ?? axis.tag,
			min: axis.min,
			default: axis.default,
			max: axis.max,
			hidden: axis.hidden
		}));
	}

	/** Public named instances, names resolved. */
	publicInstances(name: (id: number) => string | null): NamedInstance[] {
		return this.instances.map(instance => ({
			name: name(instance.nameID) ?? "",
			postScriptName: instance.postScriptNameID === null || instance.postScriptNameID === 0xFFFF
				? null
				: name(instance.postScriptNameID),
			location: Object.fromEntries(this.axes.map((axis, i) => [
				axis.tag,
				instance.coordinates[ i ]
			]))
		}));
	}

	/** The named instance at exactly this location, if any. */
	matchingInstance(): InstanceRecord | null {
		return this.instances.find(instance => instance.coordinates.every((v, i) => v === this.values[ i ]))
			?? null;
	}

	/** `gvar` deltas at this location, or `null` at the default. */
	glyphVariations(): GlyphVariations | null {
		const gvar = this.sfnt.view("gvar");

		return gvar && !this.isDefault
			? new GlyphVariations(gvar, this.coordinates)
			: null;
	}

	/** Whether `HVAR` gives advance deltas. */
	get hasAdvanceDeltas(): boolean {
		return this.sfnt.has("HVAR");
	}

	/** Advance width delta of a glyph from `HVAR`; 0 without it. */
	advanceDelta(glyph: number): number {
		const hvar = this.sfnt.view("HVAR");

		if (!hvar || this.isDefault) {
			return 0;
		}

		this.hvarStore ??= new ItemVariationStore(
			hvar,
			hvar.getUint32(4),
			this.coordinates
		);

		return advanceDelta(hvar, this.hvarStore, glyph);
	}

	/**
	 * Delta of a font-wide metric from `MVAR` (`hasc`, `cpht`, …); 0 without
	 * it.
	 */
	metricDelta(tag: string): number {
		if (this.metricCache === undefined) {
			const mvar = this.sfnt.view("MVAR");

			this.metricCache = mvar && !this.isDefault
				? metricDeltas(mvar, this.coordinates)
				: new Map();
		}

		return this.metricCache.get(tag) ?? 0;
	}
}
