/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

import { rm } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve, parse as parsePath, sep } from "node:path";

/** Remove the output directory, refusing obviously dangerous targets. */
export async function clean(out: string): Promise<void> {
	const target = resolve(out);

	const forbidden = [
		parsePath(target).root,
		homedir(),
		process.cwd()
	].map(p => resolve(p));

	if (forbidden.includes(target) || process.cwd().startsWith(target + sep)) {
		throw new Error(`Refusing to clean "${target}"`);
	}

	await rm(target, { recursive: true, force: true });
}
