/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import type { Asset } from "../core/asset.js";
import type { Format } from "../core/format.js";
import type { SourceCtor, SourceOptions } from "../core/types.js";
import { buildGlyph } from "../glyphs/outline/build.js";
import type {
	ResolvedFontOptions,
	FormatOptions,
	AssetOptions,
	Metadata,
	FontOptions,
	BuildOptions
} from "../options.js";
import { compile } from "../sfnt/compile.js";
import type { CompileResult, Result, Context } from "../types.js";
import { clean } from "./clean.js";
import { assignCodepoints } from "./codepoints.js";
import { resolveOptions } from "./resolve-options.js";
import type { OptionsOf } from "./types.js";

const MAX_GLYPHS = 0xffff - 1; // GID 0 is .notdef
/**
 * Icon font builder.
 *
 * @example
 * ```ts
 * const result = await new Font("my-icons", { height: 1000 })
 * 	.source(Local, { in: "./icons" })
 * 	.format(WOFF2, { out: "fonts" })
 * 	.asset(CSS, { prefix: "mi-" })
 * 	.build({ out: "./dist" });
 * ```
 */
export class Font {
	/**
	 * Font name: CSS `font-family`, default file name and default family name.
	 */
	public readonly name: string;
	/** Options with defaults applied. */
	public readonly options: ResolvedFontOptions;

	private sources: Array<{ ctor: SourceCtor<any>; options: object }> = [];
	private formats: Array<{
		ctor: new () => Format<any>;
		options: FormatOptions;
	}> = [];
	private assets: Array<{
		ctor: new () => Asset<any>;
		options: AssetOptions;
	}> = [];
	private meta: Metadata = {};

	/**
	 * @param name Font name (e.g. `"my-icons"`).
	 * @param options Metrics and code point range.
	 * @throws {RangeError} When options are invalid.
	 */
	constructor(name: string, options: FontOptions) {
		if (!name || typeof name !== "string") {
			throw new TypeError("Font name is required");
		}

		this.name = name;
		this.options = resolveOptions(options);
	}

	/** Add a glyph source. Sources are loaded in the order they are added. */
	source<O extends SourceOptions>(source: SourceCtor<O>, options: O): this {
		this.sources.push({ ctor: source, options });

		return this;
	}

	/** Add an output format (e.g. `TTF`, `WOFF`, `WOFF2`). */
	format<F extends Format<any>>(
		format: new () => F,
		options?: OptionsOf<F>
	): this {
		this.formats.push({ ctor: format, options: options ?? {} });

		return this;
	}

	/**
	 * Add an asset (e.g. `CSS`, `HTML`, `Manifest`), generated after all
	 * formats.
	 */
	asset<A extends Asset<any>>(
		asset: new () => A,
		options?: OptionsOf<A>
	): this {
		this.assets.push({ ctor: asset, options: options ?? {} });

		return this;
	}

	/** Merge naming/version metadata. */
	metadata(metadata: Metadata): this {
		this.meta = {
			...this.meta,
			...metadata
		};

		return this;
	}

	/**
	 * Load, convert and compile the glyphs into a TrueType font without writing
	 * files. Use `encodeWOFF` / `encodeWOFF2` from `@gottheflag/font/formats`
	 * for web formats.
	 */
	async compile(): Promise<CompileResult> {
		const ctx = await this.prepare({ out: "" });
		const sfnt = compile(ctx);

		return {
			sfnt,
			glyphs: ctx.glyphs,
			codepoints: ctx.codepoints,
			warnings: ctx.warnings
		};
	}

	/** Build the font and write every format and asset under `options.out`. */
	async build(options: BuildOptions): Promise<Result> {
		if (!options?.out) {
			throw new Error("Output directory (`out`) is required");
		}

		const ctx = await this.prepare(options);

		compile(ctx);

		if (options.clean) {
			await clean(options.out);
		}

		const files: string[] = [];

		for (const entry of this.formats) {
			const format = new entry.ctor();

			Object.assign(format, entry.options);
			format.name = entry.options.name ?? this.name;
			format.out = resolve(options.out, entry.options.out ?? ".");

			await mkdir(format.out, { recursive: true });
			files.push(await format.write(ctx, entry.options));
			ctx.formats.push(format);
		}

		for (const entry of this.assets) {
			const asset = new entry.ctor();

			Object.assign(asset, entry.options);
			asset.name = entry.options.name ?? this.name;
			asset.out = resolve(options.out, entry.options.out ?? ".");

			await mkdir(asset.out, { recursive: true });
			files.push(await asset.generate(ctx, entry.options));
		}

		return {
			font: this,
			glyphs: ctx.glyphs,
			codepoints: ctx.codepoints,
			files,
			warnings: ctx.warnings
		};
	}

	/**
	 * Fresh context per build: load sources, assign code points, convert
	 * outlines.
	 */
	private async prepare(build: BuildOptions): Promise<Context> {
		const ctx: Context = {
			font: this,
			options: this.options,
			glyphs: [],
			ttGlyphs: [],
			codepoints: {},
			metadata: { ...this.meta },
			formats: [],
			build,
			warnings: []
		};

		for (const entry of this.sources) {
			const source = new entry.ctor();

			Object.assign(source, entry.options);
			ctx.glyphs.push(...await source.load(ctx));
		}

		if (ctx.glyphs.length === 0) {
			throw new Error("No glyphs were loaded from the configured sources");
		}

		if (ctx.glyphs.length > MAX_GLYPHS) {
			throw new RangeError(`Too many glyphs (${ctx.glyphs.length} > ${MAX_GLYPHS})`);
		}

		ctx.codepoints = assignCodepoints(ctx.glyphs, this.options);

		for (const glyph of ctx.glyphs) {
			const built = buildGlyph(glyph, this.options);

			ctx.ttGlyphs.push(built.glyph);

			for (const message of built.warnings) {
				ctx.warnings.push({ glyph: glyph.name, message });
			}
		}

		return ctx;
	}
}
