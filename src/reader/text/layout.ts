/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { COMPLEX_SCRIPTS, RTL_SCRIPTS } from "../layout/shaper/complex.js";
import { normalizeClusters } from "../layout/shaper/normalize.js";
import { shapeRun } from "../layout/shaper/shape.js";
import type { GlyphInfo } from "../layout/types.js";
import type { TextOptions } from "../options.js";
import type { PositionedGlyph } from "../types.js";
import { breakOpportunities, isBreakSpace } from "./breaks.js";
import { splitRuns } from "./runs.js";
import { ShapedText } from "./shaped-text.js";
import type { Line, TextFont, TextScripts } from "./types.js";
import { visualOrder } from "./visual-order.js";
import { wrapLines } from "./wrap.js";

/** Line breaks: CR LF, CR, LF, NEL, line and paragraph separators. */
const LINE_BREAK = /\r\n|[\r\n\u0085\u2028\u2029]/g;

const TATWEEL = 0x0640;

/** Most kashidas stretched into one place. */
const MAX_KASHIDAS = 3;

/** Spaces that justification widens. */
const JUSTIFIED_SPACES = new Set([ 0x0020, 0x00A0, 0x3000 ]);

/** Code points of `text[ start, end )` with their UTF-16 offsets. */
function codePoints(
	text: string,
	start: number,
	end: number
): [ number, number ][] {
	const codes: [ number, number ][] = [];

	for (let i = start; i < end;) {
		const code = text.codePointAt(i)!;

		codes.push([ code, i ]);
		i += code > 0xFFFF ? 2 : 1;
	}

	return codes;
}

/** Sum of the advances of glyphs, optionally only some. */
function advance(
	glyphs: readonly GlyphInfo[],
	keep: (glyph: GlyphInfo) => boolean = () => true
): number {
	return glyphs.reduce(
		(sum, glyph) => sum + (keep(glyph) ? glyph.xAdvance : 0),
		0
	);
}

/**
 * Shape and place text. Paragraphs (split at line breaks) are wrapped to
 * `width` when given; each line is split into runs of one script and direction
 * (Unicode bidi levels), shaped, put in visual order, then aligned or
 * justified; lines are stacked by `lineHeight`.
 */
export function layoutText(
	font: TextFont,
	scripts: TextScripts,
	text: string,
	options: TextOptions
): ShapedText {
	const { unitsPerEm, ascender, descender, lineGap } = font.metrics;
	const size = options.size ?? unitsPerEm;
	const scale = size / unitsPerEm;
	const coordinates = options.coordinates ?? "svg";
	const originX = options.x ?? 0;
	const originY = options.y ?? 0;

	const lineHeight = options.lineHeight
		?? (ascender - descender + lineGap) * scale;

	const down = coordinates === "svg" ? 1 : -1;
	const { bidi, composers } = scripts;
	const unshaped = new Set<string>();

	const compose = composers.length > 0
		? (base: number, mark: number) => {
			for (const plugin of composers) {
				const composed = plugin.compose!(font.shaping, base, mark);

				if (composed) {
					return composed;
				}
			}

			return 0;
		}
		: undefined;

	/** Embedding levels; all `level` without a bidi plugin. */
	const levelsOf = (points: readonly number[], level: number): number[] => (bidi
		? bidi.embeddingLevels(points, level)
		: points.map(() => level));

	const language = options.language
		? options.language.padEnd(4, " ").slice(0, 4)
		: null;
	const maxWidth = options.width === undefined
		? undefined
		: options.width / scale;

	/** Shape characters at their levels into visual order. */
	const shape = (
		codes: readonly [ number, number ][],
		levels: readonly number[]
	): GlyphInfo[] => {
		const runs = splitRuns(codes, levels, options.script);
		const glyphs: GlyphInfo[] = [];

		for (const index of visualOrder(runs.map(run => run.level))) {
			const run = runs[ index ];
			const rtl = run.level % 2 === 1;
			const plugin = scripts.pluginFor(run.script);

			if ((!plugin && COMPLEX_SCRIPTS.has(run.script))
				|| (!bidi && RTL_SCRIPTS.has(run.script))) {
				unshaped.add(run.script);
			}

			const shaped = shapeRun(font.shaping, run.codes, {
				script: run.script,
				language,
				rtl,
				features: options.features ?? {},
				plugin,
				mirror: bidi?.mirrorOf
			});

			glyphs.push(...(rtl ? shaped.reverse() : shaped));
		}

		return glyphs;
	};

	/**
	 * Levels of a line: the paragraph's, with its trailing spaces reset (L1).
	 */
	const lineLevels = (
		codes: readonly [ number, number ][],
		levels: readonly number[],
		level: number
	): number[] => {
		const result = [ ...levels ];

		for (let i = codes.length - 1; i >= 0
			&& isBreakSpace(codes[ i ][ 0 ]); i--) {
			result[ i ] = level;
		}

		return result;
	};

	/** Clusters of the trailing spaces of a line. */
	const trailingOf = (codes: readonly [ number, number ][]): Set<number> => {
		const clusters = new Set<number>();

		for (let i = codes.length - 1; i >= 0
			&& isBreakSpace(codes[ i ][ 0 ]); i--) {
			clusters.add(codes[ i ][ 1 ]);
		}

		return clusters;
	};

	const lines: Line[] = [];

	const breaks = [ ...text.matchAll(LINE_BREAK) ].map(m => [
		m.index!,
		m.index! + m[ 0 ].length
	]);

	let start = 0;

	breaks.push([ text.length, text.length ]);

	for (const [ end, next ] of breaks) {
		const codes = normalizeClusters(
			codePoints(text, start, end),
			code => font.shaping.glyphIndex(code) !== 0,
			compose
		);

		const points = codes.map(([ code ]) => code);

		let level = 0;

		if (options.direction === "rtl") {
			level = 1;
		} else if (options.direction !== "ltr" && bidi) {
			level = bidi.paragraphLevel(points);
		}

		const levels = levelsOf(points, level);
		let spans: [ number, number ][] = [ [ 0, codes.length ] ];

		if (maxWidth !== undefined && codes.length > 0) {
			// Estimate widths from the paragraph shaped whole.
			const whole = shape(codes, levels);
			const byCluster = new Map<number, number>();

			for (const glyph of whole) {
				byCluster.set(
					glyph.cluster,
					(byCluster.get(glyph.cluster) ?? 0) + glyph.xAdvance
				);
			}

			const prefix = [ 0 ];

			codes.forEach(([ , cluster ], i) => {
				const first = i === 0 || codes[ i - 1 ][ 1 ] !== cluster;

				prefix.push(prefix[ i ] + (first
					? byCluster.get(cluster) ?? 0
					: 0));
			});

			const contentEnd = (from: number, to: number) => {
				let last = to;

				while (last > from && isBreakSpace(codes[ last - 1 ][ 0 ])) {
					last--;
				}

				return last;
			};

			const estimate = (from: number, to: number) => prefix[ contentEnd(
				from,
				to
			) ] - prefix[ from ];

			const measure = (from: number, to: number) => {
				const slice = codes.slice(from, to);
				const trailing = trailingOf(slice);

				return advance(
					shape(
						slice,
						lineLevels(slice, levels.slice(from, to), level)
					),
					g => !trailing.has(g.cluster)
				);
			};

			const clusters = codes.map((code, i) => i).filter(i => i === 0
				|| codes[ i ][ 1 ] !== codes[ i - 1 ][ 1 ]);

			spans = wrapLines(
				codes.length,
				breakOpportunities(codes),
				[ ...clusters.slice(1), codes.length ],
				estimate,
				measure,
				maxWidth
			);
		}

		spans.forEach(([ from, to ], i) => {
			const slice = codes.slice(from, to);

			lines.push({
				codes: slice,
				glyphs: shape(
					slice,
					lineLevels(slice, levels.slice(from, to), level)
				),
				trailing: trailingOf(slice),
				last: i === spans.length - 1,
				level
			});
		});

		start = next;
	}

	const content = (line: Line) => advance(
		line.glyphs,
		g => !line.trailing.has(g.cluster)
	);

	const frameWidth = maxWidth ?? Math.max(0, ...lines.map(content));
	const align = options.align ?? "start";
	const glyphs: PositionedGlyph[] = [];

	lines.forEach((line, index) => {
		const rtl = line.level % 2 === 1;

		if (align === "justify" && !line.last) {
			justify(line);
		}

		const width = content(line);
		let leading = 0;

		// Trailing spaces of a right-to-left line sit on its left.
		for (const glyph of line.glyphs) {
			if (!line.trailing.has(glyph.cluster)) {
				break;
			}

			leading += glyph.xAdvance;
		}

		const side = align === "left" || align === "right" || align === "center"
			? align
			: (align === "end") !== rtl ? "right" : "left";

		let pen = -leading;

		if (side === "right") {
			pen += frameWidth - width;
		} else if (side === "center") {
			pen += (frameWidth - width) / 2;
		}

		const baseline = originY + down * index * lineHeight;

		for (const info of line.glyphs) {
			glyphs.push({
				glyph: font.glyphAt(info.glyph),
				cluster: info.cluster,
				line: index,
				x: originX + (pen + info.xOffset) * scale,
				y: baseline - down * info.yOffset * scale,
				advance: info.xAdvance * scale
			});
			pen += info.xAdvance;
		}
	});

	/** Stretch a line to the frame: kashidas first for Arabic, then spaces. */
	function justify(line: Line): void {
		let extra = frameWidth - content(line);

		if (extra <= 0) {
			return;
		}

		if (options.kashida !== false) {
			extra = stretchWithKashidas(line, extra);
		}

		const gaps = line.glyphs.filter(g => JUSTIFIED_SPACES.has(g.codepoint)
			&& !line.trailing.has(g.cluster));

		for (const gap of gaps) {
			gap.xAdvance += extra / gaps.length;
		}
	}

	/** Insert tatweels at the line's kashida places; returns what's left. */
	function stretchWithKashidas(line: Line, extra: number): number {
		const tatweel = font.shaping.glyphIndex(TATWEEL);
		const width = tatweel ? font.shaping.advance(tatweel) : 0;
		const sorted = line.codes;
		const kashidas = scripts.kashidas;

		const places = width > 0 && kashidas
			? kashidas(sorted.map(([ code ]) => code))
			: [];

		if (places.length === 0) {
			return extra;
		}

		const counts = new Map<number, number>();

		let count = Math.min(
			Math.floor(extra / width),
			places.length * MAX_KASHIDAS
		);

		for (let i = 0; i < count; i++) {
			const place = places[ i % places.length ];

			counts.set(place, (counts.get(place) ?? 0) + 1);
		}

		while (count > 0) {
			const stretched: [ number, number ][] = [];

			sorted.forEach((code, i) => {
				for (let k = 0; k < (counts.get(i) ?? 0); k++) {
					stretched.push([ TATWEEL, sorted[ i - 1 ][ 1 ] ]);
				}

				stretched.push(code);
			});

			const points = stretched.map(([ code ]) => code);

			const glyphs = shape(
				stretched,
				lineLevels(
					stretched,
					levelsOf(points, line.level),
					line.level
				)
			);

			const grown = advance(glyphs, g => !line.trailing.has(g.cluster));
			const before = content(line);

			if (grown - before <= extra + 1e-9) {
				line.glyphs = glyphs;

				return extra - (grown - before);
			}

			// Too wide (joining changed): take one kashida back.
			const place = places[ (count - 1) % places.length ];

			counts.set(place, counts.get(place)! - 1);
			count--;
		}

		return extra;
	}

	return new ShapedText(glyphs, frameWidth * scale, {
		size,
		coordinates,
		x: originX,
		y: originY,
		lines: lines.length,
		lineHeight,
		ascender: ascender * scale,
		descender: descender * scale,
		precision: options.precision ?? 2,
		unshaped: [ ...unshaped ]
	});
}
