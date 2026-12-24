/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { buildGlyph } from "../src/glyphs/outline/build.js";
import { cubicToQuadratics } from "../src/glyphs/outline/quadratics.js";
import { resolveOptions } from "../src/font/resolve-options.js";
import type { TTContour } from "../src/types.js";

const HERE = dirname(fileURLToPath(import.meta.url));

const options = resolveOptions({
	height: 1000,
	descent: 200,
	centerHorizontally: false
});

const fixture = (name: string) => readFileSync(
	join(HERE, "fixtures/shapes", `${name}.svg`),
	"utf8"
);

const build = (name: string, svg = fixture(name)) => buildGlyph(
	{ name, svg },
	options
);

/**
 * Signed area of the on/off point polygon (positive = counter-clockwise, Y-up).
 */
const area = (c: TTContour) => c.reduce((sum, p, i) => {
	const q = c[ (i + 1) % c.length ];

	return sum + (p.x * q.y - q.x * p.y);
}, 0) / 2;

describe("glyph conversion", () => {
	it(
		"maps the viewBox onto the em square (Y flipped, baseline at descent)",
		() => {
			const { glyph } = build(
				"square",
				"<svg viewBox=\"0 0 10 10\"><rect width=\"10\" height=\"10\"/></svg>"
			);

			assert.deepEqual(
				[ glyph.xMin, glyph.yMin, glyph.xMax, glyph.yMax ],
				[ 0, -200, 1000, 800 ]
			);
			assert.equal(glyph.advanceWidth, 1000);
		}
	);

	it("keeps the aspect ratio of non-square viewBoxes", () => {
		const { glyph } = build("wide");

		assert.equal(glyph.advanceWidth, 1250);
		assert.deepEqual([ glyph.xMin, glyph.xMax ], [ 63, 1188 ]);
	});

	it("orients filled contours clockwise and holes counter-clockwise", () => {
		for (const name of [ "evenodd", "nonzero-hole" ]) {
			const { glyph } = build(name);

			assert.equal(glyph.contours.length, 2, name);

			const [ outer, inner ] = [
				...glyph.contours
			].sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));

			assert.ok(area(outer) < 0, `${name}: outer clockwise`);
			assert.ok(area(inner) > 0, `${name}: hole counter-clockwise`);
		}
	});

	it(
		"unions separately painted elements regardless of drawing direction",
		() => {
			const { glyph } = build("overlap");

			assert.equal(glyph.contours.length, 2);
			assert.ok(glyph.contours.every(c => area(c) < 0));
		}
	);

	it("applies transforms", () => {
		const { glyph } = build("transform");

		// A 12×12 square rotated 45° spans 12·√2 ≈ 16.97 units of a 24-unit
		// viewBox.
		assert.ok(Math.abs((glyph.xMax - glyph.xMin) - (12 * Math.SQRT2 / 24) * 1000) <= 2);
	});

	it("ignores unpainted shapes such as fill=\"none\" backgrounds", () => {
		const { glyph } = build("background-none");

		assert.equal(glyph.contours.length, 1);
		assert.ok(glyph.xMin > 0 && glyph.yMax < 800);
	});

	it("converts arcs and every basic shape", () => {
		assert.equal(build("arcs").glyph.contours.length, 1);
		assert.equal(build("shapes").glyph.contours.length, 4);
	});

	it("skips stroke-only shapes with a warning", () => {
		const { glyph, warnings } = build("stroke-only");

		assert.equal(glyph.contours.length, 0);
		assert.match(warnings.join("\n"), /stroke-only/);
	});

	it("keeps the SVG's horizontal placement by default", () => {
		const kept = buildGlyph(
			{
				name: "c",
				svg: "<svg viewBox=\"0 0 10 10\"><rect width=\"2\" height=\"2\"/></svg>"
			},
			resolveOptions({ height: 1000 })
		);

		assert.equal(kept.glyph.xMin, 0);
		assert.equal(kept.glyph.leftSideBearing, 0);
	});

	it("centers glyphs when requested", () => {
		const centered = buildGlyph(
			{
				name: "c",
				svg: "<svg viewBox=\"0 0 10 10\"><rect width=\"2\" height=\"2\"/></svg>"
			},
			resolveOptions({ height: 1000, centerHorizontally: true })
		);

		assert.equal(centered.glyph.xMin, 400);
		assert.equal(centered.glyph.leftSideBearing, 400);
	});

	it("requires a viewBox or width/height", () => {
		assert.throws(
			() => build("x", "<svg><rect width=\"1\" height=\"1\"/></svg>"),
			/viewBox/
		);
		assert.equal(
			build(
				"x",
				"<svg width=\"10px\" height=\"10\"><rect width=\"10\" height=\"10\"/></svg>"
			).glyph.xMax,
			1000
		);
	});

	it("produces integer, int16 coordinates", () => {
		const { glyph } = build("arcs");

		for (const p of glyph.contours.flat()) {
			assert.ok(Number.isInteger(p.x) && Number.isInteger(p.y));
		}
	});
});

describe("cubicToQuadratics", () => {
	const cubic = (t: number, p: number[]) => {
		const mt = 1 - t;

		return mt ** 3 * p[ 0 ]
			+ 3 * mt * mt * t * p[ 1 ]
			+ 3 * mt * t * t * p[ 2 ]
			+ t ** 3 * p[ 3 ];
	};

	it("stays within tolerance of the cubic", () => {
		const xs = [ 0, 0, 1000, 1000 ];
		const ys = [ 0, 1000, 1000, 0 ];
		const tolerance = 0.5;

		const quads = cubicToQuadratics(
			{ x: 0, y: 0 },
			{ x: 0, y: 1000 },
			{ x: 1000, y: 1000 },
			{ x: 1000, y: 0 },
			tolerance
		);

		assert.ok(quads.length > 1);

		// Every sample of the cubic must lie close to some point of the
		// approximation.
		const approx: Array<{ x: number; y: number }> = [];

		let start = {
			x: 0,
			y: 0
		};

		for (const q of quads) {
			for (let t = 0; t <= 1; t += 1 / 64) {
				const mt = 1 - t;

				approx.push({
					x: mt * mt * start.x
						+ 2 * mt * t * q.control.x
						+ t * t * q.end.x,
					y: mt * mt * start.y
						+ 2 * mt * t * q.control.y
						+ t * t * q.end.y
				});
			}

			start = q.end;
		}

		for (let t = 0; t <= 1; t += 1 / 512) {
			const p = {
				x: cubic(t, xs),
				y: cubic(t, ys)
			};

			const d = Math.min(...approx.map(a => Math.hypot(
				a.x - p.x,
				a.y - p.y
			)));

			assert.ok(
				d <= tolerance + 1,
				`deviation ${d.toFixed(3)} at t=${t}`
			);
		}
	});

	it("returns a single segment for a cubic that is already quadratic", () => {
		// Degree-elevated quadratic (0,0) (50,100) (100,0)
		const quads = cubicToQuadratics(
			{ x: 0, y: 0 },
			{ x: 100 / 3, y: 200 / 3 },
			{ x: 200 / 3, y: 200 / 3 },
			{ x: 100, y: 0 },
			0.01
		);

		assert.equal(quads.length, 1);
		assert.ok(Math.abs(quads[ 0 ].control.x - 50) < 1e-9
			&& Math.abs(quads[ 0 ].control.y - 100) < 1e-9);
	});
});

describe("transforms", () => {
	const square = (transform: string) => build(
		"t",
		`<svg viewBox="0 0 20 10"><g transform="${transform}"><rect width="10" height="10"/></g></svg>`
	);

	it("composes transform lists left to right", () => {
		const { glyph, warnings } = square("translate(10 0) scale(0.5 1)");

		assert.deepEqual(warnings, []);
		assert.deepEqual([ glyph.xMin, glyph.xMax ], [ 1000, 1500 ]);
	});

	it("ignores malformed transforms with a warning", () => {
		for (const bad of [ "translate(1 2 3)", "bogus(1)", "scale(2) junk" ]) {
			const { glyph, warnings } = square(bad);

			assert.ok(
				warnings.some(w => w.includes("ignored malformed transform")),
				bad
			);
			assert.deepEqual([ glyph.xMin, glyph.xMax ], [ 0, 1000 ], bad);
		}
	});
});
