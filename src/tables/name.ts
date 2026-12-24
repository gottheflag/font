/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Metadata } from "../options.js";
import { Writer } from "../sfnt/writer.js";
import type { FontNames } from "./types.js";

const OPTIONAL_IDS: Array<[ keyof Metadata, number ]> = [
	[ "copyright", 0 ],
	[ "trademark", 7 ],
	[ "vendor", 8 ],
	[ "designer", 9 ],
	[ "description", 10 ],
	[ "vendorURL", 11 ],
	[ "designerURL", 12 ],
	[ "license", 13 ],
	[ "licenseURL", 14 ]
];

function utf16be(str: string): Uint8Array {
	const out = new Uint8Array(str.length * 2);

	for (let i = 0; i < str.length; i++) {
		const code = str.charCodeAt(i);

		out[ i * 2 ] = code >> 8;
		out[ i * 2 + 1 ] = code & 0xff;
	}

	return out;
}

/**
 * Encode the `name` table (format 0, Windows Unicode BMP, en-US records).
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/name |
 * name table}
 * @internal
 */
export function encodeName(names: FontNames, metadata: Metadata): Uint8Array {
	const strings = new Map<number, string>([
		[ 1, names.family ],
		[ 2, names.subfamily ],
		[ 3, names.uniqueID ],
		[ 4, names.fullName ],
		[ 5, names.versionString ],
		[ 6, names.postScriptName ]
	]);

	for (const [ key, id ] of OPTIONAL_IDS) {
		const value = metadata[ key ];

		if (value != null && String(value) !== "") {
			strings.set(id, String(value));
		}
	}

	const records = [ ...strings.entries() ]
		.sort(([ a ], [ b ]) => a - b)
		.map(([ id, value ]) => ({ id, bytes: utf16be(value) }));

	const writer = new Writer()
		.uint16(0) // format
		.uint16(records.length)
		.uint16(6 + records.length * 12); // storage offset

	let offset = 0;

	for (const record of records) {
		if (record.bytes.length > 0xffff) {
			throw new RangeError(`name ID ${record.id} is too long`);
		}

		writer
			.uint16(3) // platformID: Windows
			.uint16(1) // encodingID: Unicode BMP
			.uint16(0x0409) // languageID: en-US
			.uint16(record.id)
			.uint16(record.bytes.length)
			.uint16(offset);
		offset += record.bytes.length;
	}

	for (const record of records) {
		writer.bytes(record.bytes);
	}

	return writer.toBuffer();
}
