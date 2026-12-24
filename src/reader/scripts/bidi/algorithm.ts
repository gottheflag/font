/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { embeddingLevels, paragraphLevel } from "./bidi.js";
import { mirrorOf } from "./mirror.js";
import type { BidiAlgorithm } from "../../layout/shaper/types.js";

/**
 * The Unicode Bidirectional Algorithm (UAX #9) with bracket pairs (N0) and
 * mirroring, used by the right-to-left script plugins.
 */
export const bidi: BidiAlgorithm = /* @__PURE__ */ Object.freeze({
	paragraphLevel,
	embeddingLevels,
	mirrorOf
});
