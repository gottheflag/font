/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Visual order of a line from its levels (rule L2): indices left to right.
 */
export function visualOrder(levels: readonly number[]): number[] {
	const order = levels.map((_, i) => i);

	if (levels.length === 0) {
		return order;
	}

	const highest = Math.max(...levels);
	const lowestOdd = Math.min(...levels.filter(l => l % 2 === 1), highest + 1);

	for (let level = highest; level >= lowestOdd; level--) {
		for (let i = 0; i < order.length; i++) {
			if (levels[ order[ i ] ] < level) {
				continue;
			}

			let end = i;

			while (end < order.length && levels[ order[ end ] ] >= level) {
				end++;
			}

			const reversed = order.slice(i, end).reverse();

			order.splice(i, end - i, ...reversed);
			i = end;
		}
	}

	return order;
}
