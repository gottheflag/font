/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Escape a string for use as a CSS identifier (class name).
 *
 * @see {@link https://drafts.csswg.org/cssom/#serialize-an-identifier | CSSOM
 * serialize an identifier}
 */
export function cssIdentifier(value: string): string {
	let out = "";

	for (let i = 0; i < value.length; i++) {
		const ch = value[ i ];
		const code = value.charCodeAt(i);

		if (code === 0) {
			out += "�";
		} else if ((code >= 0x01 && code <= 0x1f)
			|| code === 0x7f
			|| (i === 0 && /[0-9]/.test(ch))
			|| (i === 1 && /[0-9]/.test(ch) && value[ 0 ] === "-")) {
			out += `\\${code.toString(16)} `;
		} else if (code >= 0x80 || /[A-Za-z0-9_-]/.test(ch)) {
			out += ch;
		} else {
			out += `\\${ch}`;
		}
	}

	return out;
}

/** Escape text for HTML content and attribute values. */
export function escapeHTML(value: string): string {
	return value.replace(
		/[&<>"']/g,
		ch => ({
			"&": "&amp;",
			"<": "&lt;",
			">": "&gt;",
			"\"": "&quot;",
			"'": "&#39;"
		})[ ch ]!
	);
}
