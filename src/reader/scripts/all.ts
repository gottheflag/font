/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { arabic } from "./arabic/index.js";
import { hebrew } from "./hebrew/index.js";
import type { ScriptPlugin } from "../layout/shaper/types.js";

/**
 * Every script plugin in the package, for apps that would rather not choose.
 *
 * @example
 * const shaper = Shaper.create(allScripts);
 */
export const allScripts: readonly ScriptPlugin[] = /* @__PURE__ */ Object.freeze([ arabic, hebrew ]);
