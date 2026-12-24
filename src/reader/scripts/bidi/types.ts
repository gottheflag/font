/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { BIDI_CLASSES } from "./data.js";

/** A Unicode bidirectional character type. */
export type BidiClass = typeof BIDI_CLASSES[ number ];
