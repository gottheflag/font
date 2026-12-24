/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { tagAt } from "../../binary/view.js";
import type { Coordinates } from "../../variation/types.js";
import { USE_MARK_FILTERING_SET } from "./flags.js";
import type { FeatureRequest, Lookup, PlannedLookup } from "./types.js";

/** Scripts tried after the text's own, as HarfBuzz does. */
const FALLBACK_SCRIPTS = [ "DFLT", "dflt", "latn" ];

/**
 * A GSUB or GPOS table: script, feature and lookup lists, and feature
 * variations.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/chapter2 |
 * OpenType layout common table formats}
 */
export class LayoutTable {
	private readonly scripts: number;
	private readonly features: number;
	private readonly lookups: number;
	private readonly variations: number;
	private readonly lookupCache = new Map<number, Lookup>();

	constructor(
		readonly view: DataView,
		private readonly coordinates: Coordinates
	) {
		this.scripts = view.getUint16(4);
		this.features = view.getUint16(6);
		this.lookups = view.getUint16(8);
		this.variations = view.getUint16(2) >= 1 && view.byteLength >= 14
			? view.getUint32(10)
			: 0;
	}

	/**
	 * Plan the lookups for features under a script and language: each lookup
	 * once, in lookup-list order, with the masks of the features using it.
	 *
	 * @param scripts - OpenType script tags in order of preference.
	 * @param language - OpenType language tag, or `null` for the default.
	 * @param required - Include the language's required feature (do it in
	 * the first stage only).
	 */
	plan(
		scripts: readonly string[],
		language: string | null,
		requests: readonly FeatureRequest[],
		required = true
	): PlannedLookup[] {
		try {
			return this.planLookups(scripts, language, requests, required);
		} catch (error) {
			// A damaged script or feature list gives no lookups.
			if (error instanceof RangeError) {
				return [];
			}

			throw error;
		}
	}

	private planLookups(
		scripts: readonly string[],
		language: string | null,
		requests: readonly FeatureRequest[],
		withRequired: boolean
	): PlannedLookup[] {
		const langSys = this.langSys(scripts, language);

		if (langSys < 0) {
			return [];
		}

		const { view } = this;
		const planned = new Map<number, PlannedLookup>();
		const required = view.getUint16(langSys + 2);
		const count = view.getUint16(langSys + 4);
		const indices: number[] = [];

		for (let i = 0; i < count; i++) {
			indices.push(view.getUint16(langSys + 6 + i * 2));
		}

		const featureCount = view.getUint16(this.features);

		const add = (feature: number, mask: number, value: number) => {
			if (feature >= featureCount) {
				return;
			}

			const table = this.featureTable(feature);
			const lookupCount = view.getUint16(table + 2);

			for (let i = 0; i < lookupCount; i++) {
				const index = view.getUint16(table + 4 + i * 2);
				const existing = planned.get(index);

				if (existing) {
					existing.mask |= mask;
				} else {
					const lookup = this.lookup(index);

					if (lookup) {
						planned.set(index, { lookup, mask, value });
					}
				}
			}
		};

		if (withRequired && required !== 0xFFFF) {
			add(required, -1, 1);
		}

		for (const request of requests) {
			const feature = indices.find(i => i < featureCount
				&& this.featureTag(i) === request.tag);

			if (feature !== undefined && request.value !== 0) {
				add(feature, request.mask, request.value);
			}
		}

		return [
			...planned.values()
		].sort((a, b) => a.lookup.index - b.lookup.index);
	}

	/** Whether the script and language have the feature at all. */
	hasFeature(
		scripts: readonly string[],
		language: string | null,
		tag: string
	): boolean {
		try {
			return this.findFeature(scripts, language, tag);
		} catch (error) {
			if (error instanceof RangeError) {
				return false;
			}

			throw error;
		}
	}

	private findFeature(
		scripts: readonly string[],
		language: string | null,
		tag: string
	): boolean {
		const langSys = this.langSys(scripts, language);

		if (langSys < 0) {
			return false;
		}

		const count = this.view.getUint16(langSys + 4);
		const featureCount = this.view.getUint16(this.features);

		for (let i = 0; i < count; i++) {
			const index = this.view.getUint16(langSys + 6 + i * 2);

			if (index < featureCount && this.featureTag(index) === tag) {
				return true;
			}
		}

		return false;
	}

	/** A lookup by index, read once. */
	lookup(index: number): Lookup | null {
		const cached = this.lookupCache.get(index);

		if (cached) {
			return cached;
		}

		const { view } = this;

		if (index >= view.getUint16(this.lookups)) {
			return null;
		}

		const at = this.lookups + view.getUint16(this.lookups + 2 + index * 2);
		const flag = view.getUint16(at + 2);
		const count = view.getUint16(at + 4);
		const subtables: number[] = [];

		for (let i = 0; i < count; i++) {
			subtables.push(at + view.getUint16(at + 6 + i * 2));
		}

		const lookup: Lookup = {
			index,
			type: view.getUint16(at),
			flag,
			markSet: flag & USE_MARK_FILTERING_SET
				? view.getUint16(at + 6 + count * 2)
				: -1,
			subtables
		};

		this.lookupCache.set(index, lookup);

		return lookup;
	}

	/** Offset of the LangSys table to use, or -1. */
	private langSys(
		scripts: readonly string[],
		language: string | null
	): number {
		const { view } = this;
		const count = view.getUint16(this.scripts);

		for (const wanted of [ ...scripts, ...FALLBACK_SCRIPTS ]) {
			for (let i = 0; i < count; i++) {
				const record = this.scripts + 2 + i * 6;

				if (tagAt(view, record) !== wanted) {
					continue;
				}

				const script = this.scripts + view.getUint16(record + 4);
				const languages = view.getUint16(script + 2);

				if (language) {
					for (let l = 0; l < languages; l++) {
						const lang = script + 4 + l * 6;

						if (tagAt(view, lang) === language) {
							return script + view.getUint16(lang + 4);
						}
					}
				}

				const fallback = view.getUint16(script);

				return fallback ? script + fallback : -1;
			}
		}

		return -1;
	}

	private featureTag(feature: number): string {
		return tagAt(this.view, this.features + 2 + feature * 6);
	}

	/**
	 * Offset of a feature table, swapped by feature variations if any apply.
	 */
	private featureTable(feature: number): number {
		const substitute = this.substitution(feature);

		return substitute >= 0
			? substitute
			: this.features + this.view.getUint16(this.features
				+ 2
				+ feature * 6
				+ 4);
	}

	/** A feature variation's replacement table for `feature`, or -1. */
	private substitution(feature: number): number {
		if (this.variations === 0) {
			return -1;
		}

		const { view } = this;
		const base = this.variations;
		const count = view.getUint32(base + 4);

		for (let r = 0; r < count; r++) {
			const record = base + 8 + r * 8;
			const conditions = base + view.getUint32(record);

			if (!this.matches(conditions)) {
				continue;
			}

			const substitution = base + view.getUint32(record + 4);
			const substitutions = view.getUint16(substitution + 4);

			for (let s = 0; s < substitutions; s++) {
				const at = substitution + 6 + s * 6;

				if (view.getUint16(at) === feature) {
					return substitution + view.getUint32(at + 2);
				}
			}

			return -1;
		}

		return -1;
	}

	/** Whether every condition of a condition set holds at the location. */
	private matches(set: number): boolean {
		const { view } = this;
		const count = view.getUint16(set);

		for (let c = 0; c < count; c++) {
			const condition = set + view.getUint32(set + 2 + c * 4);

			if (view.getUint16(condition) !== 1) {
				return false;
			}

			const value = this.coordinates[ view.getUint16(condition + 2) ]
				?? 0;

			if (value < view.getInt16(condition + 4) / 16384
				|| value > view.getInt16(condition + 6) / 16384) {
				return false;
			}
		}

		return true;
	}
}
