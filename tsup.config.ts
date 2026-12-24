/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { defineConfig } from "tsup";

export default defineConfig({
	entry: {
		index: "src/index.ts",
		core: "src/core/index.ts",
		assets: "src/assets/index.ts",
		formats: "src/formats/index.ts",
		sources: "src/sources/index.ts",
		reader: "src/reader/index.ts"
	},
	format: [ "esm", "cjs" ],
	dts: true,
	sourcemap: true,
	clean: true,
	target: "es2022",
	splitting: false,
	treeshake: true,
	outDir: "dist"
});
