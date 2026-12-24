/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, it } from "node:test";
import { Font, type Result } from "../src/index.js";
import { CSS, HTML, Manifest } from "../src/assets/index.js";
import {
	TTF,
	WOFF,
	WOFF2,
	encodeWOFF,
	encodeWOFF2
} from "../src/formats/index.js";
import { Inline, Local } from "../src/sources/index.js";
import {
	checksum,
	cmapLookup,
	parseSFNT,
	parseWOFF,
	parseWOFF2
} from "./helpers.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(HERE, "fixtures");

describe("end-to-end build", () => {
	let out: string;
	let result: Result;

	before(async () => {
		out = await mkdtemp(join(tmpdir(), "gtf-font-"));
		result = await new Font("test-icons", { height: 1000, descent: 200 })
			.metadata({
				name: "Test Icons",
				vendor: "GTF",
				version: 1.25,
				copyright: "Copyright GTF"
			})
			.source(Local, { in: FIXTURES, recursive: true })
			.format(TTF, { out: "fonts" })
			.format(WOFF, { out: "fonts" })
			.format(WOFF2, { out: "fonts" })
			.asset(CSS, { prefix: "ti-" })
			.asset(HTML, { name: "index", prefix: "ti-" })
			.asset(Manifest)
			.build({ out, clean: true });
	});

	after(() => rm(out, { recursive: true, force: true }));

	it("writes every format and asset", () => {
		const names = result.files.map(f => f.slice(out.length + 1).replace(
			/\\/g,
			"/"
		));

		assert.deepEqual(names, [
			"fonts/test-icons.ttf", "fonts/test-icons.woff", "fonts/test-icons.woff2",
			"test-icons.css", "index.html", "test-icons.json"
		]);
	});

	it("produces a structurally valid TrueType font", async () => {
		const ttf = new Uint8Array(await readFile(join(
			out,
			"fonts/test-icons.ttf"
		)));

		const tables = parseSFNT(ttf);

		assert.deepEqual(
			[ ...tables.keys() ],
			[
				"OS/2",
				"cmap",
				"glyf",
				"head",
				"hhea",
				"hmtx",
				"loca",
				"maxp",
				"name",
				"post"
			]
		);
		assert.equal(ttf.length % 4, 0);
		assert.equal(checksum(ttf), 0xB1B0AFBA, "whole-font checksum");

		for (const table of tables.values()) {
			assert.equal(table.offset % 4, 0, `${table.tag} alignment`);

			const data = table.data.slice();

			if (table.tag === "head") {
				data.fill(0, 8, 12);
			}

			assert.equal(
				checksum(data),
				table.checksum,
				`${table.tag} checksum`
			);
		}

		const maxp = new DataView(tables.get("maxp")!.data.buffer);

		assert.equal(
			maxp.getUint16(4),
			result.glyphs.length + 1,
			"numGlyphs includes .notdef"
		);

		const head = new DataView(tables.get("head")!.data.buffer);

		assert.equal(head.getUint16(18), 1000, "unitsPerEm");
		assert.equal(head.getInt32(4) / 0x10000, 1.25, "fontRevision");
	});

	it("maps every code point to its glyph", async () => {
		const ttf = new Uint8Array(await readFile(join(
			out,
			"fonts/test-icons.ttf"
		)));

		const cmap = parseSFNT(ttf).get("cmap")!.data;

		result.glyphs.forEach((glyph, index) => {
			assert.equal(
				cmapLookup(cmap, result.codepoints[ glyph.name ]),
				index + 1,
				glyph.name
			);
		});
		assert.equal(cmapLookup(cmap, 0x41), 0, "unmapped code point");
	});

	it("WOFF and WOFF2 decode to the exact TrueType tables", async () => {
		const ttf = parseSFNT(new Uint8Array(await readFile(join(
			out,
			"fonts/test-icons.ttf"
		))));

		const woff = parseWOFF(new Uint8Array(await readFile(join(
			out,
			"fonts/test-icons.woff"
		))));

		const woff2 = parseWOFF2(new Uint8Array(await readFile(join(
			out,
			"fonts/test-icons.woff2"
		))));

		for (const [ tag, table ] of ttf) {
			assert.deepEqual(woff.get(tag), table.data, `WOFF ${tag}`);
			assert.deepEqual(woff2.get(tag), table.data, `WOFF2 ${tag}`);
		}
	});

	it(
		"generates CSS with the best format first and one rule per glyph",
		async () => {
			const css = await readFile(join(out, "test-icons.css"), "utf8");

			assert.match(css, /font-family: "test-icons";/);
			assert.ok(css.indexOf("test-icons.woff2") < css.indexOf("test-icons.woff\"")
				&& css.indexOf("test-icons.woff\"") < css.indexOf("test-icons.ttf"));
			assert.match(
				css,
				/url\("\.\/fonts\/test-icons\.woff2"\) format\("woff2"\)/
			);
			assert.match(
				css,
				/i\.ti-shapes::before \{ content: "\\e0[0-9a-f]{2}"; \}/
			);
			assert.equal(
				(css.match(/::before \{ content:/g) ?? []).length,
				result.glyphs.length
			);
		}
	);

	it("generates an HTML preview and a JSON manifest", async () => {
		const html = await readFile(join(out, "index.html"), "utf8");

		assert.match(html, /<!DOCTYPE html>/);
		assert.match(html, /data-name="cog"/);

		const manifest = JSON.parse(await readFile(
			join(out, "test-icons.json"),
			"utf8"
		));

		assert.equal(manifest.name, "test-icons");
		assert.deepEqual(
			manifest.codepoints,
			Object.fromEntries(Object.entries(result.codepoints).sort(([ a ], [ b ]) => (a < b
				? -1
				: 1)))
		);
	});

	it("reports stroke-only glyphs", () => {
		assert.ok(result.warnings.some(w => w.glyph === "stroke-only"
			&& /stroke-only/.test(w.message)));
	});
});

describe("code points", () => {
	const dot = (name: string, codepoint?: number) => ({
		name,
		codepoint,
		svg: "<svg viewBox=\"0 0 10 10\"><circle cx=\"5\" cy=\"5\" r=\"4\"/></svg>"
	});

	it(
		"assigns fixed code points first and fills the range around them",
		async () => {
			const { codepoints } = await new Font("t", { height: 1000 })
				.source(
					Inline,
					{ glyphs: [ dot("a"), dot("b", 0xE000), dot("c") ] }
				)
				.compile();

			assert.deepEqual(codepoints, { a: 0xE001, b: 0xE000, c: 0xE002 });
		}
	);

	it("supports supplementary code points with a format 12 cmap", async () => {
		const { sfnt } = await new Font(
			"t",
			{ height: 1000, codepoints: { start: 0xF0000, end: 0xFFFFD } }
		)
			.source(Inline, { glyphs: [ dot("a"), dot("b") ] })
			.compile();

		const cmap = parseSFNT(sfnt.data).get("cmap")!.data;

		assert.equal(cmapLookup(cmap, 0xF0000), 1);
		assert.equal(cmapLookup(cmap, 0xF0001), 2);
	});

	it("rejects duplicates and exhausted ranges", async () => {
		await assert.rejects(
			new Font("t", { height: 1000 }).source(
				Inline,
				{ glyphs: [ dot("a"), dot("a") ] }
			).compile(),
			/Duplicate glyph name/
		);
		await assert.rejects(
			new Font("t", { height: 1000 }).source(
				Inline,
				{ glyphs: [ dot("a", 0xE000), dot("b", 0xE000) ] }
			).compile(),
			/share code point/
		);
		await assert.rejects(
			new Font(
				"t",
				{ height: 1000, codepoints: { start: 0xE000, end: 0xE000 } }
			).source(Inline, { glyphs: [ dot("a"), dot("b") ] }).compile(),
			/Not enough code points/
		);
	});

	it("rejects a build with no glyphs", async () => {
		await assert.rejects(
			new Font("t", { height: 1000 }).source(
				Inline,
				{ glyphs: [] }
			).compile(),
			/No glyphs/
		);
	});
});

describe("options", () => {
	it("derives ascent/descent and validates them", () => {
		assert.deepEqual(
			[
				new Font("t", { height: 1000 }).options.ascent,
				new Font("t", { height: 1000 }).options.descent
			],
			[ 800, 200 ]
		);
		assert.equal(
			new Font("t", { height: 1000, descent: 150 }).options.ascent,
			850
		);
		assert.throws(
			() => new Font("t", { height: 1000, ascent: 900, descent: 200 }),
			/must equal height/
		);
		assert.throws(() => new Font("t", { height: 8 }), /unitsPerEm/);
	});

	it("produces byte-identical output with SOURCE_DATE_EPOCH", async () => {
		process.env.SOURCE_DATE_EPOCH = "1700000000";

		try {
			const make = () => new Font("t", { height: 1000 }).source(
				Local,
				{ in: join(FIXTURES, "shapes") }
			).compile();

			const [ a, b ] = await Promise.all([ make(), make() ]);

			assert.deepEqual(a.sfnt.data, b.sfnt.data);
			assert.deepEqual(encodeWOFF2(a.sfnt), encodeWOFF2(b.sfnt));
			assert.deepEqual(encodeWOFF(a.sfnt), encodeWOFF(b.sfnt));
		} finally {
			delete process.env.SOURCE_DATE_EPOCH;
		}
	});
});
