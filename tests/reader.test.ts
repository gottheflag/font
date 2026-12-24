/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { brotliDecompressSync, inflateSync } from "node:zlib";
import { Font } from "../src/index.js";
import { encodeWOFF, encodeWOFF2 } from "../src/formats/index.js";
import { Inline } from "../src/sources/index.js";
import {
	FontFile,
	Shaper,
	allScripts,
	arabic as arabicScript,
	decodeWOFF,
	decodeWOFF2,
	hebrew as hebrewScript
} from "../src/reader/index.js";

/** A shaper with every script plugin. */
const shaper = Shaper.create(allScripts);

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(HERE, "fixtures", "reader");

/** fontTools' view of a fixture, from `fixtures/reader/make.py`. */
interface Expected {
	glyphCount: number;
	unitsPerEm: number;
	glyphs: Record<string, {
		id: number;
		advance: number;
		lsb: number;
		segments: (string | number)[][];
	}>;
	cmap: Record<string, number>;
}

/** fontTools' view of a variable fixture at several locations. */
type ExpectedLocations = {
	location: Record<string, number>;
	normalized: Record<string, number>;
	glyphs: Record<string, {
		advance: number;
		segments: (string | number)[][];
	}>;
}[];

const ALL = JSON.parse(readFileSync(join(FIXTURES, "expected.json"), "utf8"));

const EXPECTED = ALL as Record<string, Expected>;

const fixture = (name: string) => readFileSync(join(FIXTURES, name));

/** A glyph's segments as `[ command, ...values ]` arrays. */
const flat = (font: FontFile, id: number) => font.glyphAt(id).segments.map(s => [
	s.command,
	...s.values
]);

/** Compare a parsed font with fontTools' expectations. */
function matches(font: FontFile, expected: Expected): void {
	assert.equal(font.glyphCount, expected.glyphCount);
	assert.equal(font.unitsPerEm, expected.unitsPerEm);

	for (const [ name, glyph ] of Object.entries(expected.glyphs)) {
		const ours = font.glyphAt(glyph.id);

		assert.deepEqual(
			flat(font, glyph.id),
			glyph.segments,
			`outline of ${name}`
		);
		assert.equal(ours.advance, glyph.advance, `advance of ${name}`);
		assert.equal(ours.leftSideBearing, glyph.lsb, `lsb of ${name}`);
	}

	const cmap = Object.fromEntries(font.codepoints().map(code => [
		String(code),
		font.glyphIndex(code)
	]));

	assert.deepEqual(cmap, expected.cmap);
}

describe("FontFile: TrueType", () => {
	const font = FontFile.parse(fixture("quad.ttf"));

	it("reads outlines, metrics and the cmap as fontTools does", () => {
		matches(font, EXPECTED[ "quad.ttf" ]);
	});

	it(
		"starts an all-off-curve contour between its last and first points",
		() => {
			const [ move ] = font.glyph("O")!.segments;

			assert.deepEqual(move, { command: "M", values: [ 150, 175 ] });
		}
	);

	it("shifts outlines whose xMin disagrees with the hmtx bearing", () => {
		assert.equal(font.glyph("B")!.bounds!.xMin, 75);
	});

	it("resolves composites", () => {
		const aring = font.glyph("Å")!;

		const moves = aring.segments.filter(s => s.command === "M");

		assert.equal(moves.length, 3);
		// The ring, scaled by 0.75 and moved up 20.
		assert.deepEqual(moves[ 2 ].values, [ 0.75 * 100, 0.75 * 800 + 20 ]);
	});

	it("maps supplementary characters (cmap format 12)", () => {
		assert.ok(font.has("😀"));
		assert.equal(font.glyph(0x1F600)!.id, font.glyphIndex("😀"));
	});

	it("reads names and metrics", () => {
		assert.equal(font.info.family, "Quad Test");
		assert.equal(font.info.style, "Regular");
		assert.equal(font.info.outlines, "truetype");
		assert.equal(font.name(0), "Test font");
		assert.equal(font.metrics.ascender, 800);
		assert.equal(font.metrics.descender, -200);
		assert.equal(font.metrics.capHeight, 700);
		assert.equal(font.metrics.xHeight, 500);
	});
});

describe("FontFile: CFF", () => {
	const font = FontFile.parse(fixture("cubic.otf"));

	it(
		"runs charstrings as fontTools does: subroutines, hints, flex, seac",
		() => {
			matches(font, EXPECTED[ "cubic.otf" ]);
		}
	);

	it("draws seac glyphs from the base and the moved accent", () => {
		const base = flat(font, font.glyphIndex("A"));

		const accent = flat(font, font.glyphIndex("´")).map(([ command, ...values ]) => [
			command,
			...values.map((v, i) => (v as number) + (i % 2 === 0 ? 150 : 50))
		]);

		assert.deepEqual(
			flat(font, font.glyphIndex("Á")),
			[ ...base, ...accent ]
		);
	});

	it("reads style flags", () => {
		assert.equal(font.info.outlines, "cff");
		assert.equal(font.info.weight, 700);
		assert.equal(font.info.italic, true);
		assert.equal(font.info.monospace, true);
		assert.equal(font.metrics.italicAngle, -12);
	});
});

describe("FontFile: glyph API", () => {
	const font = FontFile.parse(fixture("quad.ttf"));

	it("finds glyphs by character or code point, and caches them", () => {
		const a = font.glyph("A")!;

		assert.equal(a, font.glyph(0x41));
		assert.equal(a, font.glyphAt(a.id));
		assert.equal(font.glyph("Z"), null);
		assert.equal(font.has("Z"), false);
		assert.equal(font.glyphIndex("Z"), 0);
		assert.throws(() => font.glyphAt(font.glyphCount), RangeError);
		assert.throws(() => font.glyphAt(-1), RangeError);
	});

	it("reports blank glyphs", () => {
		const space = font.glyph(" ")!;

		assert.equal(space.empty, true);
		assert.equal(space.bounds, null);
		assert.equal(space.toPathData(), "");
		assert.equal(space.advance, 600);
	});

	it("scales, flips and moves segments", () => {
		const a = font.glyph("A")!;

		assert.deepEqual(
			a.toSegments({ coordinates: "font" })[ 1 ].values,
			[ 250, 700 ]
		);
		assert.deepEqual(a.toSegments()[ 1 ].values, [ 250, -700 ]);
		assert.deepEqual(
			a.toSegments({ size: 100, x: 10, y: 80 })[ 1 ].values,
			[ 35, 10 ]
		);
	});

	it("writes path data and SVG", () => {
		const a = font.glyph("A")!;

		assert.equal(
			a.toPathData({ size: 10 }),
			"M0.2 0L2.5 -7L4.8 0ZM1.5 -2L3.5 -2L2.5 -5Z"
		);

		const svg = a.toSVG({ size: 10 });

		assert.match(
			svg,
			/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="6" height="10" viewBox="0 0 6 10">/
		);
		assert.match(svg, /<path fill="currentColor" d="M0.2 8L2.5 1L4.8 8Z/);

		const cropped = a.toSVG({ size: 10, fit: "bounds", fill: "#000" });

		assert.match(cropped, /viewBox="0 0 4.6 7"/);
		assert.match(cropped, /d="M0 7L2.3 0L4.6 7Z/);
		assert.equal(font.glyph(" ")!.toSVG(), "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"600\" height=\"1000\" viewBox=\"0 0 600 1000\"></svg>");
	});

	it("exposes raw tables", () => {
		assert.ok(font.tables.includes("glyf"));
		assert.equal(font.table("head")!.length, 54);
		assert.equal(font.table("CFF "), null);
	});
});

describe("FontFile: collections", () => {
	const bytes = fixture("pair.ttc");

	it("opens a font by index", () => {
		assert.equal(FontFile.parse(bytes).info.family, "Quad Test");
		assert.equal(
			FontFile.parse(bytes, { index: 1 }).info.family,
			"Cubic Test"
		);
		assert.throws(
			() => FontFile.parse(bytes, { index: 2 }),
			/out of range: the collection has 2 fonts/
		);
	});

	it("opens every font", () => {
		const fonts = FontFile.parseCollection(bytes);

		assert.deepEqual(
			fonts.map(f => f.info.outlines),
			[ "truetype", "cff" ]
		);
		matches(fonts[ 1 ], EXPECTED[ "cubic.otf" ]);
		assert.equal(FontFile.parseCollection(fixture("quad.ttf")).length, 1);
	});
});

describe("WOFF and WOFF2", () => {
	const original = FontFile.parse(fixture("quad.ttf"));

	/** Same outlines and metrics as quad.ttf. */
	function sameAsOriginal(font: FontFile): void {
		for (let i = 0; i < original.glyphCount; i++) {
			assert.deepEqual(flat(font, i), flat(original, i));
			assert.equal(
				font.glyphAt(i).leftSideBearing,
				original.glyphAt(i).leftSideBearing
			);
		}

		assert.deepEqual(font.codepoints(), original.codepoints());
	}

	it("unwraps WOFF", () => {
		sameAsOriginal(FontFile.parse(decodeWOFF(
			fixture("quad.woff"),
			inflateSync
		)));
	});

	it("unwraps WOFF2, rebuilding transformed glyf, loca and hmtx", () => {
		sameAsOriginal(FontFile.parse(decodeWOFF2(
			fixture("quad.woff2"),
			brotliDecompressSync
		)));
	});

	it("returns a promise for asynchronous decompressors", async () => {
		const decoded = decodeWOFF2(
			fixture("quad.woff2"),
			async data => brotliDecompressSync(data)
		);

		assert.ok(decoded instanceof Promise);
		sameAsOriginal(FontFile.parse(await decoded));
		sameAsOriginal(FontFile.parse(await decodeWOFF(
			fixture("quad.woff"),
			async data => inflateSync(data)
		)));
	});

	it("explains how to open compressed fonts", () => {
		assert.throws(
			() => FontFile.parse(fixture("quad.woff")),
			/decodeWOFF\(/
		);
		assert.throws(
			() => FontFile.parse(fixture("quad.woff2")),
			/decodeWOFF2\(/
		);
	});

	it("rejects other data", () => {
		assert.throws(() => FontFile.parse(new Uint8Array(10)), /Not a font/);
		assert.throws(
			() => decodeWOFF(fixture("quad.ttf"), inflateSync),
			/Not a WOFF file/
		);
		assert.throws(
			() => decodeWOFF2(fixture("quad.ttf"), brotliDecompressSync),
			/Not a WOFF2 file/
		);
		assert.throws(
			() => FontFile.parse(fixture("quad.ttf").subarray(0, 40)),
			Error
		);
	});
});

describe("FontFile: variable fonts", () => {
	for (const file of [ "variable.ttf", "variable.otf" ]) {
		it(`draws ${file} at any location as fontTools does (gvar, IUP, HVAR, avar, CFF2 blends)`, () => {
			const font = FontFile.parse(fixture(file));

			for (const { location, glyphs } of ALL[ file ] as ExpectedLocations) {
				const instance = font.instance(location);

				// Glyphs are listed in glyph order.
				for (const [ id, [ name, glyph ] ] of Object.entries(glyphs).entries()) {
					const ours = instance.glyphAt(id);

					const segments = ours.segments.map(s => [
						s.command,
						...s.values
					]);

					assert.equal(
						segments.length,
						glyph.segments.length,
						`${name} at ${JSON.stringify(location)}`
					);
					segments.forEach((segment, i) => {
						assert.equal(segment[ 0 ], glyph.segments[ i ][ 0 ]);
						segment.slice(1).forEach((v, j) => {
							assert.ok(
								Math.abs((v as number) - (glyph.segments[ i ][ j + 1 ] as number)) < 1e-6,
								`${name} segment ${i}`
							);
						});
					});
					assert.ok(
						Math.abs(ours.advance - glyph.advance) < 1e-6,
						`${name} advance`
					);
				}
			}
		});
	}

	const font = FontFile.parse(fixture("variable.ttf"));

	it("describes axes and named instances", () => {
		assert.deepEqual(
			font.axes,
			[
				{
					tag: "wght",
					name: "Weight",
					min: 300,
					default: 300,
					max: 700,
					hidden: false
				}
			]
		);
		assert.deepEqual(
			font.namedInstances.map(i => [
				i.name,
				i.postScriptName,
				i.location.wght
			]),
			[
				[ "Light", "VarTest-Light", 300 ],
				[ "Regular", "VarTest-Regular", 500 ],
				[ "Bold", "VarTest-Bold", 700 ]
			]
		);
		assert.deepEqual(font.location, { wght: 300 });
		assert.equal(font.info.variable, true);
	});

	it("opens instances by name or location, clamped", () => {
		const bold = font.instance("Bold");

		assert.deepEqual(bold.location, { wght: 700 });
		assert.equal(bold.info.style, "Bold");
		assert.equal(bold.info.postScriptName, "VarTest-Bold");
		assert.equal(bold.info.weight, 700);
		assert.deepEqual(font.instance({ wght: 2000 }).location, { wght: 700 });
		assert.equal(font.instance({ wght: 650 }).info.style, "");
		assert.notEqual(bold.glyph("A"), font.glyph("A"));
	});

	it("varies metrics with MVAR", () => {
		assert.equal(font.metrics.capHeight, 700);
		assert.equal(font.instance("Bold").metrics.capHeight, 780);
	});

	it("rejects unknown axes, names and static fonts", () => {
		assert.throws(() => font.instance({ wdth: 80 }), /no "wdth" axis/);
		assert.throws(
			() => font.instance("Black"),
			/No named instance "Black"/
		);
		assert.throws(
			() => FontFile.parse(fixture("quad.ttf")).instance({ wght: 700 }),
			/Not a variable font/
		);
		assert.deepEqual(FontFile.parse(fixture("quad.ttf")).axes, []);
	});
});

describe("FontFile.text", () => {
	const font = FontFile.parse(fixture("layout.ttf"), { shaper });

	const cases = ALL[ "layout.ttf" ] as {
		text: string;
		features: string[];
		language: string | null;
		glyphs: number[][];
	}[];

	/** Our glyphs as HarfBuzz reports them: id, cluster, advance, offsets. */
	const shape = (
		text: string,
		options: Parameters<FontFile[ "text" ]>[ 1 ] = {}
	) => {
		const shaped = font.text(text, { coordinates: "font", ...options });
		let pen = 0;

		return shaped.glyphs.map(g => {
			const row = [ g.glyph.id, g.cluster, g.advance, g.x - pen, g.y ];

			pen += g.advance;

			return row;
		});
	};

	for (const { text, features, language, glyphs } of cases.filter(c => !c.text.includes("\n"))) {
		it(
			`shapes ${JSON.stringify(text)} ${features.join(" ")} ${language ?? ""} as HarfBuzz does`,
			() => {
				const overrides = Object.fromEntries(features.map(f => [
					f.replace(/^-/, ""),
					!f.startsWith("-")
				]));

				assert.deepEqual(
					shape(
						text,
						{
							features: overrides,
							language: language ? "TRK" : undefined
						}
					),
					glyphs
				);
			}
		);
	}

	it("breaks lines and stacks them by the line height", () => {
		const text = font.text("line one\nAV", { coordinates: "font" });
		const second = text.glyphs.filter(g => g.line === 1);

		assert.equal(text.lines, 2);
		assert.deepEqual(
			second.map(g => [ g.glyph.id, g.cluster, g.advance ]),
			[ [ 2, 9, 520 ], [ 3, 10, 600 ] ]
		);
		assert.equal(second[ 0 ].y, -1000);
		assert.equal(text.lineHeight, 1000);
		assert.equal(
			font.text("AV\nA", { size: 10, lineHeight: 30 }).glyphs[ 2 ].y,
			30
		);
	});

	it("scales, places and draws the text", () => {
		const text = font.text("AV", { size: 10, x: 5, y: 20 });

		assert.deepEqual(
			text.glyphs.map(g => [
				g.x,
				g.y,
				g.advance
			].map(v => Math.round(v * 1e6) / 1e6)),
			[ [ 5, 20, 5.2 ], [ 10.2, 20, 6 ] ]
		);
		assert.ok(Math.abs(text.width - 11.2) < 1e-9);
		assert.match(
			text.toPathData(),
			/^M5\.2 20L5\.2 13L10\.8 13L10\.8 20ZM10\.4 20/
		);
		assert.match(text.toSVG(), /viewBox="5 12 11\.2 10"/);
		assert.equal(
			text.toSegments().filter(s => s.command === "Z").length,
			2
		);
	});

	it("draws variable fonts at their location", () => {
		const variable = FontFile.parse(fixture("variable.ttf"), { shaper });
		const light = variable.text("AÅ", { coordinates: "font" });

		const bold = variable.instance("Bold").text(
			"AÅ",
			{ coordinates: "font" }
		);

		assert.deepEqual(light.glyphs.map(g => g.advance), [ 600, 600 ]);
		assert.deepEqual(bold.glyphs.map(g => g.advance), [ 680, 680 ]);
	});
});

describe("FontFile.text: Arabic and bidi", () => {
	const font = FontFile.parse(fixture("arabic.ttf"), { shaper });
	const cases = ALL[ "arabic.ttf" ] as { text: string; glyphs: number[][] }[];

	/** Our glyphs as HarfBuzz reports them. */
	const shape = (
		text: string,
		options: Parameters<FontFile[ "text" ]>[ 1 ] = {}
	) => {
		let pen = 0;

		return font.text(
			text,
			{ coordinates: "font", ...options }
		).glyphs.map(g => {
			const row = [ g.glyph.id, g.cluster, g.advance, g.x - pen, g.y ];

			pen += g.advance;

			return row;
		});
	};

	for (const { text, glyphs } of cases) {
		it(
			`shapes ${JSON.stringify(text)} as HarfBuzz does (forms, lam-alef, marks, cursive, mirroring)`,
			() => {
				assert.deepEqual(shape(text), glyphs);
			}
		);
	}

	it("orders mixed-direction lines visually", () => {
		const clusters = (text: string, direction?: "rtl" | "ltr") => font.text(
			text,
			{ direction }
		).glyphs.map(g => g.cluster);

		// Left to right paragraph: the Arabic word is reversed in place.
		assert.deepEqual(clusters("a بب a"), [ 0, 1, 3, 2, 4, 5 ]);
		// Right to left paragraph: the Latin run keeps its order.
		assert.deepEqual(clusters("بب aa بب"), [ 7, 6, 5, 3, 4, 2, 1, 0 ]);
		assert.deepEqual(clusters("aa", "rtl"), [ 0, 1 ]);
		assert.deepEqual(clusters("a بب", "rtl"), [ 3, 2, 1, 0 ]);
	});
});

describe("FontFile.text: wrapping and justification", () => {
	const latin = FontFile.parse(fixture("layout.ttf"), { shaper });
	const arabic = FontFile.parse(fixture("arabic.ttf"), { shaper });

	/** Text of each line, from the glyphs' clusters. */
	const lines = (text: string, shaped: ReturnType<FontFile[ "text" ]>) => {
		const result: string[] = [];

		for (const g of shaped.glyphs) {
			result[ g.line ] = (result[ g.line ] ?? "") + text[ g.cluster ];
		}

		return result;
	};

	/** Left and right ink edges of a line (spaces left out). */
	const edges = (
		text: string,
		shaped: ReturnType<FontFile[ "text" ]>,
		line: number
	) => {
		const glyphs = shaped.glyphs.filter(g => g.line === line
			&& text[ g.cluster ] !== " ");

		return [
			Math.min(...glyphs.map(g => g.x)),
			Math.max(...glyphs.map(g => g.x + g.advance))
		];
	};

	it("wraps at spaces, keeping what fits", () => {
		const text = "AV AV AV";
		const shaped = latin.text(text, { coordinates: "font", width: 1500 });

		assert.equal(shaped.lines, 3);
		assert.deepEqual(lines(text, shaped), [ "AV ", "AV ", "AV" ]);
		assert.equal(shaped.width, 1500);
		assert.deepEqual(
			lines(
				"a a a a",
				latin.text("a a a a", { coordinates: "font", width: 2400 })
			),
			[ "a a a ", "a" ]
		);
	});

	it("breaks words wider than the line between clusters", () => {
		assert.deepEqual(
			lines(
				"aaaaa",
				latin.text("aaaaa", { coordinates: "font", width: 1300 })
			),
			[ "aa", "aa", "a" ]
		);
	});

	it("breaks between ideographs but not before closing punctuation", () => {
		const text = "日本語。";

		assert.deepEqual(
			lines(text, latin.text(text, { coordinates: "font", width: 1300 })),
			[ "日本", "語。" ]
		);
	});

	it("aligns lines", () => {
		const text = "AV";

		const at = (
			align: "start" | "end" | "left" | "right" | "center"
		) => edges(
			text,
			latin.text(text, { coordinates: "font", width: 3000, align }),
			0
		);

		assert.deepEqual(at("start"), [ 0, 1120 ]);
		assert.deepEqual(at("right"), [ 1880, 3000 ]);
		assert.deepEqual(at("end"), [ 1880, 3000 ]);
		assert.deepEqual(at("center"), [ 940, 2060 ]);
		// Right to left: start is the right edge.
		assert.deepEqual(
			edges(
				"بب",
				arabic.text("بب", { coordinates: "font", width: 3000 }),
				0
			)[ 1 ],
			3000
		);
		// Without a width, lines align to the widest one.
		assert.deepEqual(
			edges(
				"a\nAV",
				latin.text("a\nAV", { coordinates: "font", align: "right" }),
				0
			),
			[ 520, 1120 ]
		);
	});

	it("justifies every line but the last by widening spaces", () => {
		const text = "a a a a";

		const shaped = latin.text(
			text,
			{ coordinates: "font", width: 2500, align: "justify" }
		);

		assert.deepEqual(edges(text, shaped, 0), [ 0, 2500 ]);
		assert.deepEqual(edges(text, shaped, 1), [ 0, 600 ]);
	});

	it("justifies Arabic with kashidas first", () => {
		const text = "بببب ببب ب";
		const tatweel = arabic.glyphIndex(0x640);

		const kashidas = (options: { kashida?: boolean }) => {
			const shaped = arabic.text(
				text,
				{
					coordinates: "font",
					width: 4000,
					align: "justify",
					...options
				}
			);

			const count = shaped.glyphs.filter(g => g.line === 0
				&& g.glyph.id === tatweel).length;

			return {
				count,
				edges: edges(text, shaped, 0)
			};
		};

		const { count, edges: [ left, right ] } = kashidas({});

		assert.ok(count >= 1);
		assert.ok(Math.abs(right - left - 4000) < 1e-6);
		assert.equal(kashidas({ kashida: false }).count, 0);
	});
});

describe("Reading fonts built by Font", () => {
	it("round-trips an icon font through TTF, WOFF and WOFF2", async () => {
		const circle = "<svg viewBox=\"0 0 10 10\"><circle cx=\"5\" cy=\"5\" r=\"4\"/></svg>";
		const square = "<svg viewBox=\"0 0 10 10\"><path d=\"M1 1H9V9H1Z\"/></svg>";

		const { sfnt, codepoints } = await new Font(
			"round-trip",
			{ height: 1000 }
		)
			.metadata({ name: "Round Trip" })
			.source(
				Inline,
				{
					glyphs: [
						{ name: "circle", svg: circle },
						{ name: "square", svg: square }
					]
				}
			)
			.compile();

		for (const bytes of [
			sfnt.data,
			decodeWOFF(encodeWOFF(sfnt), inflateSync),
			decodeWOFF2(encodeWOFF2(sfnt), brotliDecompressSync)
		]) {
			const font = FontFile.parse(bytes);

			const size = (name: string) => {
				const { xMin, yMin, xMax, yMax } = font.glyph(codepoints[ name ])!.bounds!;

				return [ Math.round(xMax - xMin), Math.round(yMax - yMin) ];
			};

			assert.equal(font.info.family, "Round Trip");
			assert.equal(font.glyph(codepoints.square)!.advance, 1000);
			assert.deepEqual(size("square"), [ 800, 800 ]);
			assert.deepEqual(size("circle"), [ 800, 800 ]);
			assert.equal(
				font.glyph(codepoints.circle)!.segments.filter(s => s.command === "Z").length,
				1
			);
		}
	});
});

describe("Shaper and script plugins", () => {
	it("needs a shaper for text, but not for glyphs", () => {
		const font = FontFile.parse(fixture("arabic.ttf"));

		assert.ok(font.glyph("ب"));
		assert.throws(() => font.text("ب"), /needs a shaper/);
	});

	it("draws scripts without their plugin unjoined and reports them", () => {
		const bare = Shaper.create();
		const font = FontFile.parse(fixture("arabic.ttf"), { shaper: bare });
		const full = FontFile.parse(fixture("arabic.ttf"), { shaper });
		const plain = font.text("بب");
		const shaped = full.text("بب");

		assert.deepEqual(plain.unshaped, [ "arab" ]);
		assert.deepEqual(shaped.unshaped, []);
		assert.notDeepEqual(
			plain.glyphs.map(g => g.glyph.id),
			shaped.glyphs.map(g => g.glyph.id)
		);
		assert.deepEqual(
			FontFile.parse(
				fixture("layout.ttf"),
				{ shaper: bare }
			).text("AV").unshaped,
			[]
		);
	});

	it("shapes the same through font.text and shaper.text", () => {
		const font = FontFile.parse(fixture("arabic.ttf"), { shaper });
		const other = FontFile.parse(fixture("arabic.ttf"));
		const ids = (text: ReturnType<FontFile[ "text" ]>) => text.glyphs.map(g => g.glyph.id);

		assert.deepEqual(ids(font.text("بسم")), ids(shaper.text(other, "بسم")));
		assert.deepEqual(
			ids(font.text("بسم")),
			ids(Shaper.create([ arabicScript ]).text(other, "بسم"))
		);
	});

	it("keeps the shaper in instances and collections", () => {
		const variable = FontFile.parse(fixture("variable.ttf"), { shaper });

		assert.equal(variable.instance("Bold").text("A").glyphs.length, 1);
		assert.equal(
			FontFile.parseCollection(
				fixture("pair.ttc"),
				{ shaper }
			)[ 1 ].text("A").glyphs.length,
			1
		);
	});

	it("rejects two plugins for one script", () => {
		assert.throws(
			() => Shaper.create([
				hebrewScript,
				{ name: "other", scripts: [ "hebr" ] }
			]),
			/two plugins/
		);
		assert.equal(
			Shaper.create([ hebrewScript, hebrewScript ]).scripts.length,
			2
		);
	});
});
