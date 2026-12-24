# Extending

`Source`, `Format` and `Asset` from `@gottheflag/font/core` are abstract
base classes. The builder creates one instance per `.source()`,
`.format()` or `.asset()` call, copies the options onto it, and then calls
it with the build context (`Context`: glyphs, code points, metadata, the
compiled font, formats written so far).

```ts
import { Source } from "@gottheflag/font/core";
import type { Glyph } from "@gottheflag/font";

class Remote extends Source<{ urls: Record<string, string> }> {
	urls: Record<string, string> = {};

	async load(): Promise<Glyph[]> {
		return Promise.all(Object.entries(this.urls).map(async ([ name, url ]) => ({
			name,
			svg: await (await fetch(url)).text()
		})));
	}
}
```

A format writes a file from the compiled font; `compile(ctx)` returns it
(`{ data, tables }`), compiled once per build:

```ts
import { writeFile } from "node:fs/promises";
import { compile, Format } from "@gottheflag/font/core";
import type { Context } from "@gottheflag/font";

class Raw extends Format {
	type = "truetype";
	extension = "bin";

	async write(ctx: Context) {
		await writeFile(this.path, compile(ctx).data);

		return this.path;
	}
}
```

Assets run after every format, so `ctx.formats` lists the font files
(their `path`, `name` and CSS `type`) to reference.
