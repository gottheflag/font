/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { layoutText } from "../text/layout.js";
import { shapingFont } from "./shaping-font.js";
import type { FontFile } from "../font-file.js";
import type { ScriptPlugin, ShapingFont } from "../layout/shaper/types.js";
import type { TextOptions } from "../options.js";
import type { ShapedText } from "../text/shaped-text.js";
import type { TextScripts } from "../text/types.js";

/**
 * Turns text into placed glyphs: the OpenType layout engine (GSUB, GPOS,
 * `kern`), normalization, line wrapping and justification, plus the script
 * plugins it was created with.
 *
 * Without plugins it shapes every script whose characters map to glyphs one by
 * one (Latin, Greek, Cyrillic, Armenian, Georgian, CJK), ligatures, kerning and
 * marks included. Arabic and Hebrew need their plugins (`arabic`, `hebrew`),
 * which also bring right-to-left and mixed-direction text. Text in a script
 * without its plugin is listed in `ShapedText.unshaped`.
 *
 * A font only bundles the shaper when it's used: opening fonts and drawing
 * glyphs doesn't need it.
 *
 * @example
 * ```ts
 * import { FontFile, Shaper, arabic } from "@gottheflag/font/reader";
 *
 * const shaper = Shaper.create([ arabic ]);
 * const font = FontFile.parse(bytes, { shaper });
 *
 * font.text("مرحبا Hello", { size: 32, width: 400 });
 * ```
 */
export class Shaper {
	/**
	 * A shaper with the given script plugins.
	 *
	 * @throws Error when two plugins shape the same script.
	 */
	static create(scripts: readonly ScriptPlugin[] = []): Shaper {
		return new Shaper(scripts);
	}

	/** The script plugins, in the order given. */
	readonly scripts: readonly ScriptPlugin[];

	readonly #lookup: TextScripts;
	readonly #fonts = new WeakMap<FontFile, ShapingFont>();

	private constructor(scripts: readonly ScriptPlugin[]) {
		const byScript = new Map<string, ScriptPlugin>();

		for (const plugin of scripts) {
			for (const script of plugin.scripts) {
				const other = byScript.get(script);

				if (other && other !== plugin) {
					throw new Error(`Script "${ script }" has two plugins: ${ other.name } and ${ plugin.name }`);
				}

				byScript.set(script, plugin);
			}
		}

		this.scripts = Object.freeze([ ...scripts ]);
		this.#lookup = {
			pluginFor: script => byScript.get(script),
			bidi: scripts.find(plugin => plugin.bidi)?.bidi,
			composers: scripts.filter(plugin => plugin.compose),
			kashidas: scripts.find(plugin => plugin.kashidas)?.kashidas
		};
	}

	/**
	 * Shapes and lays out text in a font; the same as `font.text()` for a font
	 * opened with this shaper.
	 */
	text(font: FontFile, text: string, options: TextOptions = {}): ShapedText {
		let shaping = this.#fonts.get(font);

		if (!shaping) {
			shaping = shapingFont(font);
			this.#fonts.set(font, shaping);
		}

		return layoutText(
			{
				shaping,
				metrics: font.metrics,
				glyphAt: id => font.glyphAt(id)
			},
			this.#lookup,
			text,
			options
		);
	}
}
