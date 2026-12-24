/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Context } from "../types.js";
import { encodeCmap } from "../tables/cmap.js";
import { encodeGlyf } from "../tables/glyf.js";
import { encodeHead } from "../tables/head.js";
import { encodeHhea } from "../tables/hhea.js";
import { encodeHmtx } from "../tables/hmtx.js";
import { encodeLoca, locaFormat } from "../tables/loca.js";
import { encodeMaxp } from "../tables/maxp.js";
import { computeMetrics } from "../tables/metrics.js";
import { encodeName } from "../tables/name.js";
import { resolveNames } from "../tables/names.js";
import { encodeOS2 } from "../tables/os2.js";
import { encodePost } from "../tables/post.js";
import { buildSFNT } from "./build.js";
import type { SFNTFont } from "./types.js";

/**
 * Build time used for `head.created`/`modified`. Honors `SOURCE_DATE_EPOCH` for
 * reproducible builds.
 */
function timestamp(): number {
	const env = typeof process !== "undefined"
		? process.env?.SOURCE_DATE_EPOCH
		: undefined;

	const fixed = env != null ? Number(env) : NaN;

	return Number.isFinite(fixed) ? fixed : Date.now() / 1000;
}

/**
 * Compile the context's TrueType glyphs into a complete TrueType font.
 *
 * Expects {@link Context.ttGlyphs} and {@link Context.codepoints} to be
 * populated (as done by `Font.build()` / `Font.compile()`). Custom formats can
 * call this, or read {@link Context.compiled}, to get the SFNT bytes and
 * tables.
 */
export function compile(ctx: Context): SFNTFont {
	if (ctx.compiled) {
		return ctx.compiled;
	}

	const { options, ttGlyphs, metadata } = ctx;
	const upm = options.height;
	const notdefAdvance = upm;
	const numGlyphs = ttGlyphs.length + 1;
	const revision = metadata.version ?? 1;

	const metrics = computeMetrics(ttGlyphs, notdefAdvance);
	const glyf = encodeGlyf(ttGlyphs);
	const format = locaFormat(glyf.offsets);
	const names = resolveNames(ctx.font.name, metadata, revision);

	const entries = ctx.glyphs.map((glyph, index) => ({
		codepoint: ctx.codepoints[ glyph.name ],
		gid: index + 1
	}));

	const sfnt = buildSFNT([
		{
			tag: "OS/2",
			data: encodeOS2({
				unitsPerEm: upm,
				ascent: options.ascent,
				descent: options.descent,
				installable: options.installable,
				vendor: metadata.vendor,
				codepoints: entries.map(e => e.codepoint),
				metrics
			})
		},
		{ tag: "cmap", data: encodeCmap(entries) },
		{ tag: "glyf", data: glyf.data },
		{
			tag: "head",
			data: encodeHead({
				unitsPerEm: upm,
				revision,
				timestamp: timestamp(),
				metrics,
				locaFormat: format
			})
		},
		{
			tag: "hhea",
			data: encodeHhea(
				options.ascent,
				options.descent,
				metrics,
				numGlyphs
			)
		},
		{ tag: "hmtx", data: encodeHmtx(ttGlyphs, notdefAdvance) },
		{ tag: "loca", data: encodeLoca(glyf.offsets, format) },
		{ tag: "maxp", data: encodeMaxp(numGlyphs, metrics) },
		{ tag: "name", data: encodeName(names, metadata) },
		{ tag: "post", data: encodePost(upm) }
	]);

	ctx.compiled = sfnt;

	return sfnt;
}
