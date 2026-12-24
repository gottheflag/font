/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TableDirectory } from "./types.js";

/**
 * One font inside the data: its table directory and views on its tables.
 *
 * @remarks
 * Nothing is copied. Each table view starts at the table, so offsets inside a
 * table are relative to its own start, as in the specification.
 */
export class SFNT {
	constructor(
		readonly data: Uint8Array,
		readonly tables: TableDirectory
	) {}

	has(tag: string): boolean {
		return this.tables.has(tag);
	}

	/** A view on the table, or `null` when the font doesn't have it. */
	view(tag: string): DataView | null {
		const entry = this.tables.get(tag);

		if (!entry) {
			return null;
		}

		return new DataView(
			this.data.buffer,
			this.data.byteOffset + entry.offset,
			entry.length
		);
	}

	/** The table's bytes (not copied), or `null`. */
	bytes(tag: string): Uint8Array | null {
		const entry = this.tables.get(tag);

		if (!entry) {
			return null;
		}

		return this.data.subarray(entry.offset, entry.offset + entry.length);
	}

	/** Like {@link SFNT.view}, but throws when the table is missing. */
	require(tag: string): DataView {
		const view = this.view(tag);

		if (!view) {
			throw new Error(`Font has no "${tag}" table`);
		}

		return view;
	}
}
