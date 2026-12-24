/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/** Where a table lives inside the font data. */
export interface TableEntry {
	offset: number;
	length: number;
}

/** The table directory of one font: tag to location. */
export type TableDirectory = Map<string, TableEntry>;

/** What the first four bytes say the data is. */
export type Signature = "truetype" | "cff" | "collection" | "woff" | "woff2" | "unknown";
