/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Extension points: base classes for your own sources, formats and assets,
 * and the TrueType compiler they build on.
 */

export { Source } from "./source.js";
export { Format } from "./format.js";
export { Asset } from "./asset.js";
export { compile } from "../sfnt/compile.js";
export type { SourceCtor, SourceOptions } from "./types.js";
export type { SFNTFont, TableRecord } from "../sfnt/types.js";
