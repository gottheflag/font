/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Source } from "./source.js";

/**
 * Options type accepted by a source; its fields are copied onto the source
 * instance.
 */
export type SourceOptions = object;

/** Constructor of a {@link Source}. */
export type SourceCtor<Options extends SourceOptions = SourceOptions> = new () => Source<Options>;
