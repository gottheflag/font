/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { bytesOf, viewOf } from "./binary/view.js";
import type { FontBytes } from "./types.js";
import { CFFOutlines } from "./cff/outlines.js";
import { characterMap } from "./cmap/character-map.js";
import type { CharacterMap } from "./cmap/types.js";
import { GlyfOutlines } from "./glyf/outlines.js";
import { Glyph } from "./glyph/glyph.js";
import type { ParseOptions, TextOptions } from "./options.js";
import { OutlineBuilder } from "./outline/builder.js";
import { collectionOffsets } from "./sfnt/collection.js";
import { readDirectory } from "./sfnt/directory.js";
import { SFNT } from "./sfnt/sfnt.js";
import { signatureOf } from "./sfnt/signature.js";
import type { Shaper } from "./shaper/shaper.js";
import type { ShapingSource } from "./shaper/types.js";
import type { ShapedText } from "./text/shaped-text.js";
import { Variation } from "./variation/variation.js";
import { readHead } from "./tables/head.js";
import { readHhea } from "./tables/hhea.js";
import { readMetric } from "./tables/hmtx.js";
import { readGlyphCount } from "./tables/maxp.js";
import { readName } from "./tables/name.js";
import { readOS2 } from "./tables/os2.js";
import { readPost } from "./tables/post.js";
import type {
	HeadTable,
	HheaTable,
	HorizontalMetric,
	OS2Table
} from "./tables/types.js";
import type {
	FontInfo,
	FontMetrics,
	GlyphFrame,
	Location,
	NamedInstance,
	OutlineFormat,
	VariationAxis
} from "./types.js";

/** `OS/2.fsSelection` bit: the typographic metrics are the line metrics. */
const USE_TYPO_METRICS = 1 << 7;

/** `OS/2.fsSelection` bit: italic. */
const ITALIC = 1;

/** `head.macStyle` bit: italic. */
const MAC_ITALIC = 2;

/** Open the font whose table directory starts at `offset`. */
function open(
	data: Uint8Array,
	offset: number,
	shaper: Shaper | undefined
): FontFile {
	return new FontFile(
		new SFNT(data, readDirectory(viewOf(data), offset)),
		undefined,
		shaper
	);
}

/** Throw unless the data is an uncompressed font or collection. */
function check(view: DataView): void {
	const signature = signatureOf(view);

	if (signature === "woff") {
		throw new Error("This is a WOFF font: unwrap it first with decodeWOFF(bytes, inflate)");
	}

	if (signature === "woff2") {
		throw new Error("This is a WOFF2 font: unwrap it first with decodeWOFF2(bytes, decompress)");
	}

	if (signature === "unknown") {
		throw new Error("Not a font: expected TrueType, OpenType or a collection");
	}
}

/**
 * A font file opened for reading: TrueType (`.ttf`), OpenType with PostScript
 * outlines (`.otf`, CFF or CFF2), or one font of a collection (`.ttc`, `.otc`).
 *
 * @remarks
 * Opening reads only the table directory. Tables are read the first time
 * they're needed and each glyph is decoded on first request, then kept, so a
 * font with 60 000 glyphs costs only what you use. The bytes are not copied:
 * don't modify them while the font is in use.
 *
 * WOFF and WOFF2 are compressed wrappers; unwrap them with `decodeWOFF` or
 * `decodeWOFF2` first.
 *
 * @example
 * ```ts
 * const font = FontFile.parse(await readFile("JetBrainsMono-Regular.ttf"));
 *
 * font.info.family;               // "JetBrains Mono"
 * font.glyph("A")?.toSVG({ size: 64 });
 * ```
 */
export class FontFile {
	/**
	 * Open a font. For a collection, `options.index` picks the font;
	 * `options.shaper` enables {@link FontFile.text}.
	 */
	static parse(bytes: FontBytes, options: ParseOptions = {}): FontFile {
		const data = bytesOf(bytes);
		const view = viewOf(data);

		check(view);

		if (signatureOf(view) !== "collection") {
			return open(data, 0, options.shaper);
		}

		const offsets = collectionOffsets(view);
		const index = options.index ?? 0;

		if (!Number.isInteger(index) || index < 0 || index >= offsets.length) {
			throw new RangeError(`Font index ${index} is out of range: the collection has ${offsets.length} fonts`);
		}

		return open(data, offsets[ index ], options.shaper);
	}

	/**
	 * Open every font of a collection; a single font gives a one-item array.
	 * `options.shaper` enables {@link FontFile.text}; `index` is ignored.
	 */
	static parseCollection(
		bytes: FontBytes,
		options: ParseOptions = {}
	): FontFile[] {
		const data = bytesOf(bytes);
		const view = viewOf(data);

		check(view);

		if (signatureOf(view) !== "collection") {
			return [ open(data, 0, options.shaper) ];
		}

		return collectionOffsets(view).map(offset => open(
			data,
			offset,
			options.shaper
		));
	}

	/** Number of glyphs in the font. */
	readonly glyphCount: number;
	/** The kind of outlines the font stores. */
	readonly outlineFormat: OutlineFormat;

	private readonly head: HeadTable;
	private readonly hhea: HheaTable | null;
	private readonly glyphs = new Map<number, Glyph>();
	private cmapCache: CharacterMap | null = null;
	private os2Cache: OS2Table | null | undefined;
	private infoCache: FontInfo | null = null;
	private metricsCache: FontMetrics | null = null;
	private outlinesCache: GlyfOutlines | CFFOutlines | null | undefined;
	private readonly variation: Variation | null;

	/**
	 * @internal Use {@link FontFile.parse} and {@link FontFile.instance}.
	 */
	constructor(
		private readonly sfnt: SFNT,
		location?: Location,
		private readonly shaper?: Shaper
	) {
		this.head = readHead(sfnt.require("head"));
		this.variation = sfnt.has("fvar")
			? new Variation(sfnt, location)
			: null;

		const hhea = sfnt.view("hhea");

		this.hhea = hhea ? readHhea(hhea) : null;

		const maxp = sfnt.view("maxp");

		this.glyphCount = maxp ? readGlyphCount(maxp) : 0;

		if (sfnt.has("glyf") && sfnt.has("loca")) {
			this.outlineFormat = "truetype";
		} else if (sfnt.has("CFF2")) {
			this.outlineFormat = "cff2";
		} else if (sfnt.has("CFF ")) {
			this.outlineFormat = "cff";
		} else {
			this.outlineFormat = "none";
		}
	}

	/** Size of the em square in font units, usually 1000 or 2048. */
	get unitsPerEm(): number {
		return this.head.unitsPerEm;
	}

	/** Tags of the tables in the font, in directory order. */
	get tables(): string[] {
		return [ ...this.sfnt.tables.keys() ];
	}

	/** The raw bytes of a table (not copied), or `null`. */
	table(tag: string): Uint8Array | null {
		return this.sfnt.bytes(tag);
	}

	/**
	 * The text of a `name` table entry, English preferred, or `null`.
	 *
	 * @see {@link
	 * https://learn.microsoft.com/en-us/typography/opentype/spec/name#name-ids
	 * |
	 * Name IDs}
	 */
	name(id: number): string | null {
		return readName(this.sfnt.view("name"), id);
	}

	/** Names, style and classification. */
	get info(): FontInfo {
		if (this.infoCache) {
			return this.infoCache;
		}

		const os2 = this.os2();
		const post = this.sfnt.view("post");
		const name = (id: number) => this.name(id) ?? "";
		const family = this.name(16) ?? name(1);
		const variation = this.variation;

		const named = variation && !variation.isDefault
			? variation.matchingInstance()
			: null;

		let style = this.name(17) ?? name(2);
		let fullName = name(4);
		let postScriptName = name(6);
		let weight = os2?.weightClass || 400;

		if (variation && !variation.isDefault) {
			style = named ? name(named.nameID) : "";
			fullName = style ? `${family} ${style}` : family;
			postScriptName = named?.postScriptNameID && named.postScriptNameID !== 0xFFFF
				? name(named.postScriptNameID)
				: "";

			const wght = variation.axes.findIndex(axis => axis.tag === "wght");

			if (wght >= 0) {
				weight = variation.values[ wght ];
			}
		}

		this.infoCache = {
			family,
			style,
			fullName,
			postScriptName,
			version: name(5),
			copyright: name(0),
			designer: name(9),
			manufacturer: name(8),
			license: name(13),
			weight,
			width: os2?.widthClass || 5,
			italic: os2
				? (os2.fsSelection & ITALIC) !== 0
				: (this.head.macStyle & MAC_ITALIC) !== 0,
			monospace: post ? readPost(post).isFixedPitch : false,
			variable: this.sfnt.has("fvar"),
			outlines: this.outlineFormat
		};

		return this.infoCache;
	}

	/** Vertical metrics in font units. */
	get metrics(): FontMetrics {
		if (this.metricsCache) {
			return this.metricsCache;
		}

		const os2 = this.os2();
		const post = this.sfnt.view("post");
		const postTable = post ? readPost(post) : null;
		const delta = (tag: string) => this.variation?.metricDelta(tag) ?? 0;
		let ascender = this.hhea?.ascender ?? 0;
		let descender = this.hhea?.descender ?? 0;
		let lineGap = this.hhea?.lineGap ?? 0;

		// MVAR varies the typographic metrics only (hhea has no tags).
		if (os2
			&& ((os2.fsSelection & USE_TYPO_METRICS)
				|| (ascender === 0 && descender === 0))) {
			ascender = os2.typoAscender + delta("hasc");
			descender = os2.typoDescender + delta("hdsc");
			lineGap = os2.typoLineGap + delta("hlgp");
		}

		if (ascender === 0 && descender === 0) {
			ascender = this.head.yMax;
			descender = this.head.yMin;
		}

		this.metricsCache = {
			unitsPerEm: this.head.unitsPerEm,
			ascender,
			descender,
			lineGap,
			capHeight: (os2?.capHeight ?? 0) + delta("cpht"),
			xHeight: (os2?.xHeight ?? 0) + delta("xhgt"),
			italicAngle: postTable?.italicAngle ?? 0,
			underlinePosition: (postTable?.underlinePosition
				?? 0) + delta("undo"),
			underlineThickness: (postTable?.underlineThickness
				?? 0) + delta("unds")
		};

		return this.metricsCache;
	}

	/** Glyph index of a character (or code point); 0 when the font lacks it. */
	glyphIndex(character: string | number): number {
		const code = typeof character === "number"
			? character
			: character.codePointAt(0);

		return code === undefined ? 0 : this.cmap().glyphOf(code);
	}

	/** Whether the font has a glyph for the character (or code point). */
	has(character: string | number): boolean {
		return this.glyphIndex(character) !== 0;
	}

	/**
	 * The glyph of a character, or `null` when the font lacks it.
	 *
	 * @param character - A single character (the first code point of a longer
	 * string is used) or a code point.
	 */
	glyph(character: string | number): Glyph | null {
		const id = this.glyphIndex(character);

		return id === 0 ? null : this.glyphAt(id);
	}

	/**
	 * A glyph by its index; 0 is `.notdef`, the "missing character" box.
	 *
	 * @throws RangeError when the index is outside `[ 0, glyphCount )`.
	 */
	glyphAt(id: number): Glyph {
		if (!Number.isInteger(id) || id < 0 || id >= this.glyphCount) {
			throw new RangeError(`Glyph index ${id} is out of range [ 0, ${this.glyphCount} )`);
		}

		const cached = this.glyphs.get(id);

		if (cached) {
			return cached;
		}

		const metric = this.metric(id);
		const pen = new OutlineBuilder();
		const outlines = this.outlines();
		let { advance, leftSideBearing } = metric;
		let phantomAdvance = advance;

		if (outlines instanceof GlyfOutlines) {
			phantomAdvance = outlines.draw(id, pen);
		} else if (outlines) {
			outlines.draw(id, pen);
		}

		const variation = this.variation;

		const glyph = new Glyph(
			id,
			advance,
			leftSideBearing,
			pen.segments,
			this.frame()
		);

		if (!variation || variation.isDefault) {
			this.glyphs.set(id, glyph);

			return glyph;
		}

		// At an instance: HVAR advances when present, else the phantom points;
		// the bearing is where the varied ink starts.
		advance = variation.hasAdvanceDeltas
			? advance + variation.advanceDelta(id)
			: phantomAdvance;
		leftSideBearing = glyph.bounds?.xMin ?? 0;

		const varied = new Glyph(
			id,
			advance,
			leftSideBearing,
			pen.segments,
			this.frame()
		);

		this.glyphs.set(id, varied);

		return varied;
	}

	/** Axes of a variable font; empty for static fonts. */
	get axes(): VariationAxis[] {
		return this.variation?.publicAxes(id => this.name(id)) ?? [];
	}

	/** Preset locations of a variable font ("Bold", "Light Italic", …). */
	get namedInstances(): NamedInstance[] {
		return this.variation?.publicInstances(id => this.name(id)) ?? [];
	}

	/**
	 * The axis values this font is drawn at: the defaults, or the location
	 * given to {@link FontFile.instance}, clamped to each axis's range.
	 */
	get location(): Location {
		const variation = this.variation;

		if (!variation) {
			return {};
		}

		return Object.fromEntries(variation.axes.map((axis, i) => [
			axis.tag,
			variation.values[ i ]
		]));
	}

	/**
	 * The font at another location of its design space: any weight, width or
	 * other axis value of a variable font.
	 *
	 * @param location - Axis values in user units (`{ wght: 700 }`), clamped
	 * to each axis's range; axes left out keep this font's values. Or the name
	 * of a named instance (`"Bold"`).
	 * @returns A new `FontFile` over the same bytes, with its own glyph cache.
	 * Glyph outlines, advances and metrics are interpolated exactly (no
	 * rounding), so instances in between animate smoothly.
	 * @throws When the font isn't variable, an axis doesn't exist, or no
	 * named instance has that name.
	 *
	 * @example
	 * ```ts
	 * const bold = font.instance({ wght: 700 });
	 * const named = font.instance("SemiBold Italic");
	 * ```
	 */
	instance(location: Location | string): FontFile {
		if (!this.variation) {
			throw new Error("Not a variable font: it has no fvar table");
		}

		if (typeof location === "string") {
			const found = this.namedInstances.find(instance => instance.name === location);

			if (!found) {
				const names = this.namedInstances.map(instance => `"${instance.name}"`).join(", ");

				throw new Error(`No named instance "${location}"; the font has ${names || "none"}`);
			}

			return new FontFile(this.sfnt, found.location, this.shaper);
		}

		return new FontFile(
			this.sfnt,
			{ ...this.location, ...location },
			this.shaper
		);
	}

	/**
	 * Shape and lay out text with the shaper given to {@link FontFile.parse}:
	 * characters become glyphs through the font's substitutions (ligatures,
	 * contextual alternates, locale forms) and are placed with its positioning
	 * (kerning, mark attachment), as HarfBuzz does for horizontal text. Lines
	 * break at line feeds, and to a `width` when given.
	 *
	 * @example
	 * ```ts
	 * const shaper = Shaper.create([ arabic ]);
	 * const font = FontFile.parse(bytes, { shaper });
	 * const text = font.text("Hello => world", { size: 32 });
	 *
	 * text.toSVG();
	 * Path.from(text.toSegments());
	 * font.text("office", { features: { liga: false } });
	 * ```
	 *
	 * @throws Error when the font was opened without a shaper.
	 */
	text(text: string, options: TextOptions = {}): ShapedText {
		if (!this.shaper) {
			throw new Error("font.text() needs a shaper: FontFile.parse(bytes, { shaper: Shaper.create() })");
		}

		return this.shaper.text(this, text, options);
	}

	/**
	 * @internal What the shaper reads from the font; not part of the API.
	 */
	shapingSource(): ShapingSource {
		return {
			view: tag => this.sfnt.view(tag),
			coordinates: this.variation?.coordinates ?? [],
			glyphIndex: code => this.cmap().glyphOf(code)
		};
	}

	/** Default horizontal metrics of a glyph from `hmtx`. */
	private metric(id: number): HorizontalMetric {
		return readMetric(
			this.sfnt.view("hmtx"),
			this.hhea?.numberOfHMetrics ?? 0,
			id
		);
	}

	/** Every code point the font maps to a glyph, ascending. */
	codepoints(): number[] {
		return this.cmap().codepoints();
	}

	private cmap(): CharacterMap {
		this.cmapCache ??= characterMap(this.sfnt.view("cmap"));

		return this.cmapCache;
	}

	private os2(): OS2Table | null {
		if (this.os2Cache === undefined) {
			const view = this.sfnt.view("OS/2");

			this.os2Cache = view ? readOS2(view) : null;
		}

		return this.os2Cache;
	}

	private frame(): GlyphFrame {
		const { unitsPerEm, ascender, descender } = this.metrics;

		return {
			unitsPerEm,
			ascender,
			descender
		};
	}

	private outlines(): GlyfOutlines | CFFOutlines | null {
		if (this.outlinesCache !== undefined) {
			return this.outlinesCache;
		}

		switch (this.outlineFormat) {
			case "truetype":
				this.outlinesCache = new GlyfOutlines(
					this.sfnt.require("glyf"),
					this.sfnt.require("loca"),
					this.head.indexToLocFormat === 1,
					this.glyphCount,
					id => this.metric(id),
					this.variation?.glyphVariations() ?? null
				);
				break;
			case "cff2":
				this.outlinesCache = new CFFOutlines(
					this.sfnt.require("CFF2"),
					true,
					this.variation?.coordinates ?? []
				);
				break;
			case "cff":
				this.outlinesCache = new CFFOutlines(
					this.sfnt.require("CFF "),
					false
				);
				break;
			default:
				this.outlinesCache = null;
		}

		return this.outlinesCache;
	}
}
