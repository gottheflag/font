/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "../options.js";
import type { FontNames } from "./types.js";

/**
 * PostScript names: printable ASCII 33–126 except `[](){}<>/%`, at most 63
 * characters.
 *
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/name#name-ids |
 * name ID 6}
 */
function sanitizePostScriptName(name: string): string {
	const clean = name.replace(
		/[^\x21-\x7e]|[\[\](){}<>\/%]/g,
		""
	).slice(0, 63);

	return clean || "Untitled";
}

/** Apply defaults to the user's metadata. */
export function resolveNames(
	fontName: string,
	metadata: Metadata,
	revision: number
): FontNames {
	const family = metadata.family ?? metadata.name ?? fontName;
	const subfamily = metadata.subfamily ?? "Regular";

	const fullName = metadata.name
		?? (subfamily === "Regular" ? family : `${family} ${subfamily}`);
	const postScriptName = sanitizePostScriptName(metadata.postScriptName
		?? `${family}-${subfamily}`);

	const rawVersion = metadata.fileVersion != null
		? String(metadata.fileVersion)
		: revision.toFixed(3);
	const versionString = /^version /i.test(rawVersion)
		? rawVersion
		: `Version ${rawVersion}`;

	const uniqueID = `${revision.toFixed(3)};${metadata.vendor ?? "NONE"};${postScriptName}`;

	return {
		family,
		subfamily,
		fullName,
		postScriptName,
		versionString,
		uniqueID
	};
}
