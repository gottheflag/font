/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * A decompressor: compressed bytes in, raw bytes out. Synchronous ones (like
 * Node's `zlib.inflateSync` / `zlib.brotliDecompressSync`) make the decoder
 * synchronous; ones returning a promise (like a `DecompressionStream` wrapper)
 * make it return a promise.
 */
export type Decompress<R extends Uint8Array | Promise<Uint8Array>> = (
	data: Uint8Array
) => R;

/** A table to place in an SFNT. */
export interface TableData {
	tag: string;
	data: Uint8Array;
}
