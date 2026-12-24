/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Attach } from "../types.js";
import type { GlyphInfo } from "../types.js";

/**
 * Turn attachments into final offsets: a mark moves with its base, minus the
 * advances between them; a cursive glyph takes its parent's vertical offset.
 * Parents are resolved first (HarfBuzz's `propagate_attachment_offsets`).
 */
export function propagateAttachments(buffer: GlyphInfo[], rtl: boolean): void {
	const done = new Uint8Array(buffer.length);

	const resolve = (i: number, depth: number): void => {
		const info = buffer[ i ];
		const j = info.parent;

		if (done[ i ]
			|| info.attach === Attach.None
			|| j < 0
			|| j >= buffer.length
			|| depth > 32) {
			done[ i ] = 1;

			return;
		}

		done[ i ] = 1;
		resolve(j, depth + 1);

		const parent = buffer[ j ];

		if (info.attach === Attach.Cursive) {
			info.yOffset += parent.yOffset;

			return;
		}

		info.xOffset += parent.xOffset;
		info.yOffset += parent.yOffset;

		if (!rtl) {
			for (let k = j; k < i; k++) {
				info.xOffset -= buffer[ k ].xAdvance;
				info.yOffset -= buffer[ k ].yAdvance;
			}
		} else {
			for (let k = j + 1; k <= i; k++) {
				info.xOffset += buffer[ k ].xAdvance;
				info.yOffset += buffer[ k ].yAdvance;
			}
		}
	};

	for (let i = 0; i < buffer.length; i++) {
		resolve(i, 0);
	}
}
