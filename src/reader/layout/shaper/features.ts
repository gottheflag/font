/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { FeatureRequest } from "../common/types.js";
import type { ScriptPlugin } from "./types.js";

/** Mask bit every glyph carries: global features. */
export const GLOBAL_MASK = 1;

/** Mask bit of positional feature `form` (an index into a plugin's `forms`). */
export function formMask(form: number): number {
	return 1 << (1 + form);
}

/** Mask bit of glyphs that couldn't be mirrored, for `rtlm`. */
export const RTLM_MASK = 1 << 9;

/** GPOS features on by default (HarfBuzz). */
const GPOS_DEFAULT = [ "abvm", "blwm", "mark", "mkmk", "curs", "dist", "kern" ];

/** Turn tags into requests with overrides applied (false or 0 drops one). */
function request(
	tags: readonly string[],
	overrides: Readonly<Record<string, boolean | number>>,
	forms: readonly string[] = []
): FeatureRequest[] {
	return tags.map(tag => {
		const override = overrides[ tag ];
		let mask = GLOBAL_MASK;

		if (tag === "rtlm") {
			mask = RTLM_MASK;
		}

		const form = forms.indexOf(tag);

		if (form >= 0) {
			mask = formMask(form);
		}

		return {
			tag,
			mask,
			value: override === undefined || override === true
				? 1
				: override === false ? 0 : override
		};
	});
}

/**
 * The GSUB stages for a run, as HarfBuzz plans them: each stage's lookups run
 * to completion before the next stage starts. User features join the last stage
 * unless a stage already has them.
 */
export function substitutionStages(
	script: string,
	rtl: boolean,
	overrides: Readonly<Record<string, boolean | number>>,
	plugin?: ScriptPlugin
): FeatureRequest[][] {
	const direction = rtl ? [ "rtla", "rtlm" ] : [ "ltra", "ltrm" ];
	let stages: string[][];

	if (plugin?.stages) {
		stages = plugin.stages(direction);
	} else {
		stages = [
			[ "rvrn" ],
			[
				...direction,
				"ccmp",
				"locl",
				"rlig",
				"calt",
				"clig",
				"liga",
				"rclt"
			]
		];
	}

	const known = new Set(stages.flat());

	stages[ stages.length - 1 ].push(...Object.keys(overrides).filter(tag => !known.has(tag)));

	if (script === "hang") {
		// Like HarfBuzz and Uniscribe: Hangul never gets `calt`, which some CJK
		// fonts (Noto Sans CJK, Source Han) fill with jamo lookups.
		stages = stages.map(tags => tags.filter(tag => tag !== "calt"));
	}

	return stages.map(tags => request(tags, overrides, plugin?.forms));
}

/** The GPOS features for a run. */
export function positioningFeatures(
	overrides: Readonly<Record<string, boolean | number>>
): FeatureRequest[] {
	const tags = [
		...GPOS_DEFAULT,
		...Object.keys(overrides).filter(tag => !GPOS_DEFAULT.includes(tag))
	];

	return request(tags, overrides);
}
