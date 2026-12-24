/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { decodeMacRoman } from "./mac-roman.js";

/** Decode UTF-16BE bytes. */
function decodeUTF16(view: DataView, offset: number, length: number): string {
	const units: number[] = [];

	for (let i = 0; i + 1 < length; i += 2) {
		units.push(view.getUint16(offset + i));
	}

	let text = "";

	// Chunked to stay below the engine's argument limit.
	for (let i = 0; i < units.length; i += 4096) {
		text += String.fromCharCode(...units.slice(i, i + 4096));
	}

	return text;
}

/**
 * Decode one record, or `null` for encodings the reader doesn't handle (legacy
 * CJK code pages on platforms 1 and 3).
 */
function decodeRecord(
	view: DataView,
	platform: number,
	encoding: number,
	offset: number,
	length: number
): string | null {
	if (offset + length > view.byteLength) {
		return null;
	}

	if (platform === 0
		|| (platform === 3
			&& (encoding === 0 || encoding === 1 || encoding === 10))) {
		return decodeUTF16(view, offset, length);
	}

	if (platform === 1 && encoding === 0) {
		return decodeMacRoman(new Uint8Array(
			view.buffer,
			view.byteOffset + offset,
			length
		));
	}

	return null;
}

/**
 * The text of a `name` entry, preferring English.
 *
 * @remarks
 * Takes the Windows en-US record, else the first Mac English record, else the
 * last record that decodes. This is the choice fontTools' `getDebugName` makes,
 * so names match common tooling.
 *
 * @see {@link https://learn.microsoft.com/en-us/typography/opentype/spec/name
 * | name}
 */
export function readName(view: DataView | null, nameID: number): string | null {
	if (!view || view.byteLength < 6) {
		return null;
	}

	const count = view.getUint16(2);
	const storage = view.getUint16(4);
	let mac: string | null = null;
	let found: string | null = null;

	for (let i = 0; i < count; i++) {
		const record = 6 + i * 12;

		if (record + 12 > view.byteLength) {
			break;
		}

		if (view.getUint16(record + 6) !== nameID) {
			continue;
		}

		const platform = view.getUint16(record);
		const language = view.getUint16(record + 4);

		const text = decodeRecord(
			view,
			platform,
			view.getUint16(record + 2),
			storage + view.getUint16(record + 10),
			view.getUint16(record + 8)
		);

		if (text === null) {
			continue;
		}

		found = text;

		if (platform === 3 && language === 0x409) {
			return text;
		}

		if (platform === 1 && language === 0) {
			mac ??= text;
		}
	}

	return mac ?? found;
}
