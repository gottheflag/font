/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Asset } from "../core/asset.js";
import type { Format } from "../core/format.js";

export type OptionsOf<T> = T extends Format<infer O> ? O : T extends Asset<infer O> ? O : never;
