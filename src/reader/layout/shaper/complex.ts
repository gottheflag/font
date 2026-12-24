/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Scripts the default shaper gets wrong: they need a script plugin. Text in one
 * of them without its plugin is still drawn (letters unjoined, in logical
 * order) and the script is listed in `ShapedText.unshaped`.
 *
 * TODO: when `scriptOf` learns more scripts (Telugu, Kannada, Malayalam, Oriya,
 * Sinhala, Khmer, Myanmar, Tibetan, ...), list the complex ones here too, until
 * their plugins exist (see scripts/index.ts).
 */
export const COMPLEX_SCRIPTS: ReadonlySet<string> = new Set([
	"arab",
	"syrc",
	"nko ",
	"mand",
	"hebr",
	"dev2",
	"bng2",
	"gur2",
	"gjr2",
	"tml2"
]);

/**
 * Right-to-left scripts the default shaper can do once there's a bidi plugin.
 */
export const RTL_SCRIPTS: ReadonlySet<string> = new Set([ "thaa" ]);
