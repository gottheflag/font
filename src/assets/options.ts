/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AssetOptions } from "../options.js";
import type { TemplateData } from "./types.js";

/** Options for {@link CSS}. */
export interface CSSOptions extends AssetOptions {
	/**
	 * Class name prefix, e.g. `"gi-"` → `<i class="gi-home">`. Default `""`.
	 */
	prefix?: string;
	/**
	 * Element the icon classes apply to. Default `"i"`. Ignored when `selector`
	 * is set.
	 */
	tag?: string;
	/**
	 * Custom base selector (e.g. `".icon"`) used instead of the tag/prefix
	 * attribute selectors.
	 */
	selector?: string;
	/** Replace the built-in stylesheet. */
	template?: (data: TemplateData) => string;
}

/** Options for {@link HTML}. */
export interface HTMLOptions extends AssetOptions {
	/** Class prefix shown in the copyable class names. Default `""`. */
	prefix?: string;
	/** Tag shown in the copyable snippets. Default `"i"`. */
	tag?: string;
	/** Page title. Defaults to the font name. */
	title?: string;
	/** Replace the built-in page. */
	template?: (data: TemplateData) => string;
}
