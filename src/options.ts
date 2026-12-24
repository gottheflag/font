/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CodepointRange } from "./types.js";

/** Options for {@link Font.build}. */
export interface BuildOptions {
	/**
	 * Output directory. Format and asset `out` paths are resolved against it.
	 */
	out: string;
	/**
	 * Delete `out` before writing. Refuses to delete the filesystem root, the
	 * home directory or the working directory.
	 */
	clean?: boolean;
}

/**
 * Font naming and version metadata, written to the `name`, `head` and `OS/2`
 * tables.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/name#name-ids |
 * name IDs}
 */
export type Metadata = Partial<{
	/** Name ID 0. */
	copyright: string;
	/** Name ID 1. Defaults to `name`, then the font name. */
	family: string;
	/** Name ID 2. Defaults to `"Regular"`. */
	subfamily: string;
	/** Name ID 4 (full font name). Defaults to the family name. */
	name: string;
	/**
	 * Name ID 6. Sanitized to printable ASCII without spaces (max 63 chars).
	 */
	postScriptName: string;
	/** Name ID 7. */
	trademark: string;
	/**
	 * Name ID 8 (manufacturer). The first 4 characters also become
	 * `OS/2.achVendID`.
	 */
	vendor: string;
	/** Name ID 9. */
	designer: string;
	/** Name ID 10. */
	description: string;
	/** Name ID 11. */
	vendorURL: string;
	/** Name ID 12. */
	designerURL: string;
	/** Name ID 13. */
	license: string;
	/** Name ID 14. */
	licenseURL: string;
	/** Font revision (`head.fontRevision`), e.g. `1.2`. Defaults to `1`. */
	version: number;
	/**
	 * Name ID 5. Prefixed with `"Version "` when missing. Defaults to `version`
	 * with 3 decimals.
	 */
	fileVersion: string | number;
}>;

/** Options shared by all formats. */
export interface FormatOptions {
	/** File name without extension. Defaults to the font name. */
	name?: string;
	/** Output directory, relative to {@link BuildOptions.out}. */
	out?: string;
}

/** Options shared by all assets. */
export interface AssetOptions {
	/** File name without extension. Defaults to the font name. */
	name?: string;
	/** Output directory, relative to {@link BuildOptions.out}. */
	out?: string;
}

/** Options for the {@link Font} constructor. */
export interface FontOptions {
	/**
	 * Units per em (the em-square height). Typically `1000`. Range 16–16384.
	 */
	height: number;
	/**
	 * Code point range used for glyphs without a fixed code point. Defaults to
	 * the BMP Private Use Area (U+E000–U+F8FF).
	 */
	codepoints?: CodepointRange;
	/**
	 * Distance from the baseline to the top of the em square. Defaults to
	 * `height - descent`, or 80% of `height`.
	 */
	ascent?: number;
	/**
	 * Distance from the baseline to the bottom of the em square (positive).
	 * Defaults to `height - ascent`.
	 */
	descent?: number;
	/**
	 * `false` sets `OS/2.fsType` to "Restricted License embedding" (0x0002).
	 * Browsers ignore it; desktop apps may refuse to embed the font. Default
	 * `true` (installable, 0x0000).
	 */
	installable?: boolean;
	/**
	 * Maximum distance, in font units, between a cubic curve and its quadratic
	 * approximation. Default `0.5`.
	 */
	tolerance?: number;
	/**
	 * Center each glyph's outline horizontally inside its advance width.
	 * Default `false` (keep the SVG's own placement).
	 */
	centerHorizontally?: boolean;
}

/** {@link FontOptions} with every default applied. */
export interface ResolvedFontOptions {
	height: number;
	codepoints: CodepointRange;
	ascent: number;
	descent: number;
	installable: boolean;
	tolerance: number;
	centerHorizontally: boolean;
}
