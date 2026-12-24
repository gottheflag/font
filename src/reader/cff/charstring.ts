/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { OutlineBuilder } from "../outline/builder.js";
import type { CharstringContext } from "./types.js";

/** Deepest subroutine nesting allowed (the CFF limit is 10). */
const MAX_DEPTH = 32;

/**
 * Most operators one glyph may execute. Real glyphs use a few hundred; the
 * limit stops damaged subroutines that call each other exponentially.
 */
const MAX_OPERATORS = 200_000;

/** Subroutine number bias for an INDEX of `count` entries. */
function bias(count: number): number {
	if (count < 1240) {
		return 107;
	}

	return count < 33900 ? 1131 : 32768;
}

/** Interpreter state for one glyph. */
class State {
	stack: number[] = [];
	x = 0;
	y = 0;
	stems = 0;
	/** The width (or its absence) has been taken off the stack. */
	widthDone = false;
	vsindex = 0;
	ended = false;
	operators = 0;
	readonly transient: number[] = [];

	constructor(
		readonly context: CharstringContext,
		readonly pen: OutlineBuilder
	) {
		this.widthDone = context.cff2;
	}

	/**
	 * Drop a leading width argument at the first stack-clearing operator.
	 *
	 * @param odd - The operator takes an odd number of arguments, so an even
	 * count means a width comes first.
	 */
	width(odd: boolean): void {
		if (this.widthDone) {
			return;
		}

		this.widthDone = true;

		if (this.stack.length > 0 && (this.stack.length % 2 === 1) !== odd) {
			this.stack.shift();
		}
	}

	moveTo(dx: number, dy: number): void {
		this.x += dx;
		this.y += dy;
		this.pen.moveTo(this.x, this.y);
	}

	lineTo(dx: number, dy: number): void {
		this.x += dx;
		this.y += dy;
		this.pen.lineTo(this.x, this.y);
	}

	curveTo(
		dx1: number,
		dy1: number,
		dx2: number,
		dy2: number,
		dx3: number,
		dy3: number
	): void {
		const x1 = this.x + dx1;
		const y1 = this.y + dy1;
		const x2 = x1 + dx2;
		const y2 = y1 + dy2;

		this.x = x2 + dx3;
		this.y = y2 + dy3;
		this.pen.cubicTo(x1, y1, x2, y2, this.x, this.y);
	}
}

/** Alternate horizontal and vertical lines (`hlineto` / `vlineto`). */
function alternateLines(state: State, horizontal: boolean): void {
	for (const delta of state.stack) {
		if (horizontal) {
			state.lineTo(delta, 0);
		} else {
			state.lineTo(0, delta);
		}

		horizontal = !horizontal;
	}
}

/**
 * Alternate curves starting horizontal or vertical (`hvcurveto` / `vhcurveto`).
 */
function alternateCurves(state: State, horizontal: boolean): void {
	const s = state.stack;

	for (let i = 0; i + 4 <= s.length; i += 4) {
		const last = i + 5 === s.length ? s[ i + 4 ] : 0;

		if (horizontal) {
			state.curveTo(s[ i ], 0, s[ i + 1 ], s[ i + 2 ], last, s[ i + 3 ]);
		} else {
			state.curveTo(0, s[ i ], s[ i + 1 ], s[ i + 2 ], s[ i + 3 ], last);
		}

		horizontal = !horizontal;
	}
}

/** Count stem hints: pairs of arguments. */
function stems(state: State): void {
	state.width(false);
	state.stems += state.stack.length >> 1;
	state.stack.length = 0;
}

/** Execute an escaped (`12 x`) operator. */
function escaped(state: State, operator: number): void {
	const s = state.stack;

	switch (operator) {
		case 35: { // flex
			state.curveTo(s[ 0 ], s[ 1 ], s[ 2 ], s[ 3 ], s[ 4 ], s[ 5 ]);
			state.curveTo(s[ 6 ], s[ 7 ], s[ 8 ], s[ 9 ], s[ 10 ], s[ 11 ]);
			break;
		}
		case 34: { // hflex
			const y = state.y;

			state.curveTo(s[ 0 ], 0, s[ 1 ], s[ 2 ], s[ 3 ], 0);
			state.curveTo(s[ 4 ], 0, s[ 5 ], y - state.y, s[ 6 ], 0);
			break;
		}
		case 36: { // hflex1
			const y = state.y;

			state.curveTo(s[ 0 ], s[ 1 ], s[ 2 ], s[ 3 ], s[ 4 ], 0);
			state.curveTo(
				s[ 5 ],
				0,
				s[ 6 ],
				s[ 7 ],
				s[ 8 ],
				y - state.y - s[ 7 ]
			);
			break;
		}
		case 37: { // flex1
			const x = state.x;
			const y = state.y;

			state.curveTo(s[ 0 ], s[ 1 ], s[ 2 ], s[ 3 ], s[ 4 ], s[ 5 ]);

			const dx = state.x + s[ 6 ] + s[ 8 ] - x;
			const dy = state.y + s[ 7 ] + s[ 9 ] - y;

			if (Math.abs(dx) > Math.abs(dy)) {
				state.curveTo(
					s[ 6 ],
					s[ 7 ],
					s[ 8 ],
					s[ 9 ],
					s[ 10 ],
					y - state.y - s[ 7 ] - s[ 9 ]
				);
			} else {
				state.curveTo(
					s[ 6 ],
					s[ 7 ],
					s[ 8 ],
					s[ 9 ],
					x - state.x - s[ 6 ] - s[ 8 ],
					s[ 10 ]
				);
			}

			break;
		}
		case 3: { // and
			const b = s.pop()!;
			const a = s.pop()!;

			s.push(a && b ? 1 : 0);

			return;
		}
		case 4: { // or
			const b = s.pop()!;
			const a = s.pop()!;

			s.push(a || b ? 1 : 0);

			return;
		}
		case 5: // not
			s.push(s.pop() ? 0 : 1);

			return;
		case 9: // abs
			s.push(Math.abs(s.pop()!));

			return;
		case 10: // add
			s.push(s.pop()! + s.pop()!);

			return;
		case 11: { // sub
			const b = s.pop()!;

			s.push(s.pop()! - b);

			return;
		}
		case 12: { // div
			const b = s.pop()!;

			s.push(s.pop()! / b);

			return;
		}
		case 14: // neg
			s.push(-s.pop()!);

			return;
		case 15: // eq
			s.push(s.pop() === s.pop() ? 1 : 0);

			return;
		case 18: // drop
			s.pop();

			return;
		case 20: { // put
			const index = s.pop()!;

			state.transient[ index ] = s.pop()!;

			return;
		}
		case 21: // get
			s.push(state.transient[ s.pop()! ] ?? 0);

			return;
		case 22: { // ifelse
			const v2 = s.pop()!;
			const v1 = s.pop()!;
			const s2 = s.pop()!;
			const s1 = s.pop()!;

			s.push(v1 <= v2 ? s1 : s2);

			return;
		}
		case 23: // random
			s.push(Math.random());

			return;
		case 24: // mul
			s.push(s.pop()! * s.pop()!);

			return;
		case 26: // sqrt
			s.push(Math.sqrt(s.pop()!));

			return;
		case 27: // dup
			s.push(s[ s.length - 1 ]);

			return;
		case 28: { // exch
			const b = s.pop()!;
			const a = s.pop()!;

			s.push(b, a);

			return;
		}
		case 29: { // index
			const i = s.pop()!;

			s.push(s[ s.length - 1 - Math.max(0, i) ]);

			return;
		}
		case 30: { // roll
			const j = s.pop()!;
			const n = s.pop()!;

			if (n > 0) {
				const items = s.splice(s.length - n, n);
				const shift = ((j % n) + n) % n;

				s.push(...items.slice(n - shift), ...items.slice(0, n - shift));
			}

			return;
		}
	}

	s.length = 0;
}

/** Run the charstring bytes in `[ start, end )`. */
function execute(
	state: State,
	start: number,
	end: number,
	depth: number
): void {
	const { view, cff2 } = state.context;
	const s = state.stack;
	let at = start;

	if (depth > MAX_DEPTH) {
		throw new Error("CFF subroutines nest too deeply");
	}

	while (at < end && !state.ended) {
		const b0 = view.getUint8(at++);

		if (b0 >= 32) {
			if (b0 <= 246) {
				s.push(b0 - 139);
			} else if (b0 <= 250) {
				s.push((b0 - 247) * 256 + view.getUint8(at++) + 108);
			} else if (b0 <= 254) {
				s.push(-(b0 - 251) * 256 - view.getUint8(at++) - 108);
			} else {
				s.push(view.getInt32(at) / 65536);
				at += 4;
			}

			continue;
		}

		if (++state.operators > MAX_OPERATORS) {
			throw new Error("CFF charstring runs too long");
		}

		switch (b0) {
			case 28:
				s.push(view.getInt16(at));
				at += 2;
				continue;
			case 1: // hstem
			case 3: // vstem
			case 18: // hstemhm
			case 23: // vstemhm
				stems(state);
				continue;
			case 19: // hintmask
			case 20: // cntrmask
				stems(state);
				at += (state.stems + 7) >> 3;
				continue;
			case 21: // rmoveto
				state.width(false);
				state.pen.close();
				state.moveTo(s[ s.length - 2 ] ?? 0, s[ s.length - 1 ] ?? 0);
				break;
			case 22: // hmoveto
				state.width(true);
				state.pen.close();
				state.moveTo(s[ s.length - 1 ] ?? 0, 0);
				break;
			case 4: // vmoveto
				state.width(true);
				state.pen.close();
				state.moveTo(0, s[ s.length - 1 ] ?? 0);
				break;
			case 5: // rlineto
				for (let i = 0; i + 2 <= s.length; i += 2) {
					state.lineTo(s[ i ], s[ i + 1 ]);
				}

				break;
			case 6: // hlineto
				alternateLines(state, true);
				break;
			case 7: // vlineto
				alternateLines(state, false);
				break;
			case 8: // rrcurveto
				for (let i = 0; i + 6 <= s.length; i += 6) {
					state.curveTo(
						s[ i ],
						s[ i + 1 ],
						s[ i + 2 ],
						s[ i + 3 ],
						s[ i + 4 ],
						s[ i + 5 ]
					);
				}

				break;
			case 24: { // rcurveline
				let i = 0;

				for (; i + 6 <= s.length - 2; i += 6) {
					state.curveTo(
						s[ i ],
						s[ i + 1 ],
						s[ i + 2 ],
						s[ i + 3 ],
						s[ i + 4 ],
						s[ i + 5 ]
					);
				}

				state.lineTo(s[ i ], s[ i + 1 ]);
				break;
			}
			case 25: { // rlinecurve
				let i = 0;

				for (; i + 2 <= s.length - 6; i += 2) {
					state.lineTo(s[ i ], s[ i + 1 ]);
				}

				state.curveTo(
					s[ i ],
					s[ i + 1 ],
					s[ i + 2 ],
					s[ i + 3 ],
					s[ i + 4 ],
					s[ i + 5 ]
				);
				break;
			}
			case 26: { // vvcurveto
				let i = 0;
				let dx1 = 0;

				if (s.length % 2 === 1) {
					dx1 = s[ 0 ];
					i = 1;
				}

				for (; i + 4 <= s.length; i += 4) {
					state.curveTo(
						dx1,
						s[ i ],
						s[ i + 1 ],
						s[ i + 2 ],
						0,
						s[ i + 3 ]
					);
					dx1 = 0;
				}

				break;
			}
			case 27: { // hhcurveto
				let i = 0;
				let dy1 = 0;

				if (s.length % 2 === 1) {
					dy1 = s[ 0 ];
					i = 1;
				}

				for (; i + 4 <= s.length; i += 4) {
					state.curveTo(
						s[ i ],
						dy1,
						s[ i + 1 ],
						s[ i + 2 ],
						s[ i + 3 ],
						0
					);
					dy1 = 0;
				}

				break;
			}
			case 30: // vhcurveto
				alternateCurves(state, false);
				break;
			case 31: // hvcurveto
				alternateCurves(state, true);
				break;
			case 10: // callsubr
			case 29: { // callgsubr
				const subrs = b0 === 10
					? state.context.localSubrs
					: state.context.globalSubrs;

				if (!subrs) {
					throw new Error("CFF charstring calls a local subroutine that doesn't exist");
				}

				const [ from, to ] = subrs.range((s.pop()
					?? 0) + bias(subrs.count));

				execute(state, from, to, depth + 1);
				continue;
			}
			case 11: // return
				return;
			case 14: { // endchar
				if (cff2) {
					break;
				}

				state.width(false);
				state.pen.close();

				if (s.length === 4) {
					const [ adx, ady, base, accent ] = s;

					state.context.accent(base, 0, 0, state.pen);
					state.context.accent(accent, adx, ady, state.pen);
				}

				state.ended = true;
				s.length = 0;

				return;
			}
			case 15: // vsindex
				state.vsindex = s.pop() ?? 0;
				continue;
			case 16: { // blend
				const count = s.pop() ?? 0;
				const scalars = state.context.scalars(state.vsindex);
				const regions = scalars.length;
				const base = s.length - count * (regions + 1);

				for (let i = 0; i < count; i++) {
					for (let r = 0; r < regions; r++) {
						s[ base + i ] += s[ base
							+ count
							+ i * regions
							+ r ] * scalars[ r ];
					}
				}

				s.length = base + count;
				continue;
			}
			case 12:
				escaped(state, view.getUint8(at++));
				continue;
			default:
				// Reserved operators clear the stack.
				break;
		}

		s.length = 0;
	}
}

/**
 * Draw the Type 2 or CFF2 charstring in `[ start, end )`.
 *
 * @remarks
 * Hints are skipped; widths are ignored in favor of `hmtx`. An `endchar` with
 * four extra arguments draws an accented glyph from two Standard Encoding
 * glyphs, as the deprecated `seac` did.
 *
 * @see {@link
 * https://adobe-type-tools.github.io/font-tech-notes/pdfs/5177.Type2.pdf
 * | Type 2 Charstring Format}
 * @see {@link
 * https://learn.microsoft.com/en-us/typography/opentype/spec/cff2charstr
 * | CFF2 Charstring Format}
 */
export function drawCharstring(
	context: CharstringContext,
	start: number,
	end: number,
	pen: OutlineBuilder
): void {
	const state = new State(context, pen);

	execute(state, start, end, 0);
	pen.close();
}
