/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import {
	IGNORE_BASE_GLYPHS,
	IGNORE_LIGATURES,
	IGNORE_MARKS,
	BASE,
	LIGATURE,
	MARK,
	MARK_ATTACHMENT_TYPE,
	USE_MARK_FILTERING_SET
} from "../common/flags.js";
import type { LayoutTable } from "../common/layout-table.js";
import type { PlannedLookup } from "../common/types.js";
import { applyPositioningSubtable } from "../gpos/apply.js";
import { propagateAttachments } from "../gpos/attachments.js";
import { applyKernTable } from "../gpos/kern-table.js";
import { firstGlyphs } from "../common/first-glyphs.js";
import { applySubstitutionSubtable, isReverse } from "../gsub/apply.js";
import { Attach } from "../types.js";
import type { GlyphInfo, LayoutContext } from "../types.js";
import {
	GLOBAL_MASK,
	RTLM_MASK,
	formMask,
	positioningFeatures,
	substitutionStages
} from "./features.js";
import type { ShapingFont, ShapingPlan } from "./types.js";
import { isIgnorable, isMark } from "./unicode.js";

/** Context passed to every lookup of one run. */
function createContext(
	font: ShapingFont,
	table: LayoutTable | null,
	buffer: GlyphInfo[],
	rtl: boolean,
	apply: (index: number, at: number) => boolean
): LayoutContext {
	let ligatures = 0;

	return {
		view: table?.view ?? new DataView(new ArrayBuffer(0)),
		buffer,
		rtl,
		accepts(info, flag, markSet) {
			const klass = info.props & 0xFF;

			if ((klass === BASE && flag & IGNORE_BASE_GLYPHS)
				|| (klass === LIGATURE && flag & IGNORE_LIGATURES)
				|| (klass === MARK && flag & IGNORE_MARKS)) {
				return false;
			}

			if (klass === MARK) {
				if (flag & USE_MARK_FILTERING_SET) {
					return font.gdef.inMarkSet(markSet, info.glyph);
				}

				if (flag & MARK_ATTACHMENT_TYPE) {
					return (flag & MARK_ATTACHMENT_TYPE) === (info.props & 0xFF00);
				}
			}

			return true;
		},
		props(glyph, fallback) {
			return font.gdef.hasClasses
				? font.gdef.glyphClass(glyph) | (font.gdef.markClass(glyph) << 8)
				: fallback;
		},
		nextLigature: () => ++ligatures,
		variationDelta: (outer, inner) => font.gdef.store?.delta(outer, inner)
			?? 0,
		applyNested: apply
	};
}

/** Run planned lookups over the buffer. */
function run(
	context: LayoutContext,
	lookups: readonly PlannedLookup[],
	gpos: boolean,
	apply: (lookup: PlannedLookup, offset: number, at: number) => number
): void {
	for (const planned of lookups) {
		try {
			runLookup(context, planned, gpos, apply);
		} catch (error) {
			// A damaged lookup is skipped, as HarfBuzz's sanitizer would.
			if (!(error instanceof RangeError)) {
				throw error;
			}
		}
	}
}

/** Run one planned lookup over the buffer. */
function runLookup(
	context: LayoutContext,
	planned: PlannedLookup,
	gpos: boolean,
	apply: (lookup: PlannedLookup, offset: number, at: number) => number
): void {
	const { buffer } = context;
	const { lookup, mask } = planned;
	const first = lookup.first ??= firstGlyphs(context.view, lookup, gpos);

	if (isReverse(context, lookup)) {
		for (let i = buffer.length - 1; i >= 0; i--) {
			if (first.has(buffer[ i ].glyph)
				&& (buffer[ i ].mask & mask)
				&& context.accepts(buffer[ i ], lookup.flag, lookup.markSet)) {
				lookup.subtables.some(subtable => apply(
					planned,
					subtable,
					i
				) >= 0);
			}
		}

		return;
	}

	let i = 0;

	while (i < buffer.length) {
		const info = buffer[ i ];

		if (first.has(info.glyph)
			&& (info.mask & mask)
			&& context.accepts(info, lookup.flag, lookup.markSet)) {
			const length = buffer.length;
			let next = -1;

			for (const subtable of lookup.subtables) {
				next = apply(planned, subtable, i);

				if (next >= 0) {
					break;
				}
			}

			if (next >= 0) {
				i = next > i || buffer.length < length ? next : i + 1;
				continue;
			}
		}

		i++;
	}
}

/** Apply a nested lookup's subtables at one position. */
function nested(
	table: LayoutTable,
	index: number,
	at: number,
	apply: (lookup: PlannedLookup, offset: number, at: number) => number,
	mask: number
): boolean {
	const lookup = table.lookup(index);

	if (!lookup) {
		return false;
	}

	return lookup.subtables.some(subtable => apply(
		{ lookup, mask, value: 1 },
		subtable,
		at
	) >= 0);
}

/**
 * Shape one run of text: characters to glyphs, substitutions (GSUB), advances
 * and positioning (GPOS, or the `kern` table), as HarfBuzz's default shaper
 * does for horizontal text. A script plugin in the plan changes the feature
 * stages, adds positional forms and runs its fallback.
 *
 * @param codes - The run's code points with their UTF-16 offsets.
 * @returns Glyphs in visual order with advances and offsets in font units.
 */
export function shapeRun(
	font: ShapingFont,
	codes: readonly [ number, number ][],
	plan: ShapingPlan
): GlyphInfo[] {
	const plugin = plan.plugin;
	const forms = plugin?.formsOf?.(codes.map(([ code ]) => code)) ?? null;

	const buffer: GlyphInfo[] = codes.map(([ source, cluster ], i) => {
		let code = source;
		let mask = GLOBAL_MASK;

		// Right to left: mirror what the font can mirror, else leave it to
		// rtlm.
		if (plan.rtl && plan.mirror) {
			const mirror = plan.mirror(code);

			if (mirror >= 0 && font.glyphIndex(mirror) !== 0) {
				code = mirror;
			} else if (mirror >= 0) {
				mask |= RTLM_MASK;
			}
		}

		if (forms && forms[ i ] >= 0) {
			mask |= formMask(forms[ i ]);
		}

		const glyph = font.glyphIndex(code);

		return {
			glyph,
			cluster,
			codepoint: code,
			mask,
			props: font.gdef.hasClasses
				? font.gdef.glyphClass(glyph) | (font.gdef.markClass(glyph) << 8)
				: isMark(code) ? MARK : BASE,
			ligId: 0,
			ligComp: 0,
			xAdvance: 0,
			yAdvance: 0,
			xOffset: 0,
			yOffset: 0,
			attach: Attach.None,
			parent: -1
		};
	});

	const scripts = [ plan.script ];
	const overrides = plan.features;

	if (font.gsub) {
		const gsub = font.gsub;

		const apply = (
			planned: PlannedLookup,
			offset: number,
			at: number
		): number => applySubstitutionSubtable(
			context,
			planned.lookup,
			offset,
			at,
			planned.mask,
			planned.value
		);

		const context = createContext(
			font,
			gsub,
			buffer,
			plan.rtl,
			(index, at) => nested(gsub, index, at, apply, -1)
		);

		substitutionStages(
			plan.script,
			plan.rtl,
			overrides,
			plugin
		).forEach((stage, i) => {
			run(
				context,
				gsub.plan(scripts, plan.language, stage, i === 0),
				false,
				apply
			);

			if (plugin?.fallback
				&& stage.some(feature => feature.tag === "rlig")) {
				plugin.fallback(context, font, plan);
			}
		});
	} else if (plugin?.fallback) {
		plugin.fallback(
			createContext(font, null, buffer, plan.rtl, () => false),
			font,
			plan
		);
	}

	// Invisible characters show as the space glyph (zero width), as in
	// HarfBuzz; without a space glyph they are dropped.
	for (let i = buffer.length - 1; i >= 0; i--) {
		const info = buffer[ i ];

		if (isIgnorable(info.codepoint)) {
			if (font.space) {
				info.glyph = font.space;
			} else {
				buffer.splice(i, 1);
			}
		}
	}

	for (const info of buffer) {
		info.xAdvance = isIgnorable(info.codepoint)
			? 0
			: font.advance(info.glyph);
	}

	let kerned = false;

	if (font.gpos) {
		const gpos = font.gpos;

		const apply = (
			planned: PlannedLookup,
			offset: number,
			at: number
		): number => applyPositioningSubtable(
			context,
			planned.lookup,
			offset,
			at,
			planned.mask
		);

		const context = createContext(
			font,
			gpos,
			buffer,
			plan.rtl,
			(index, at) => nested(gpos, index, at, apply, -1)
		);

		run(
			context,
			gpos.plan(scripts, plan.language, positioningFeatures(overrides)),
			true,
			apply
		);
		kerned = gpos.hasFeature(scripts, plan.language, "kern");
	}

	if (!kerned && font.kern && overrides.kern !== false) {
		applyKernTable(font.kern, buffer);
	}

	// Marks take no room (HarfBuzz: zero mark widths by GDEF, late).
	for (const info of buffer) {
		if ((info.props & 0xFF) === MARK) {
			info.xAdvance = 0;
			info.yAdvance = 0;
		}
	}

	propagateAttachments(buffer, plan.rtl);

	return buffer;
}
