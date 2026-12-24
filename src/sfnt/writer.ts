/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Big-endian binary writer that grows as data is appended.
 *
 * All write methods return the writer so calls can be chained.
 *
 * @internal
 */
export class Writer {
	private buffer = new Uint8Array(256);
	private view = new DataView(this.buffer.buffer);
	private length = 0;

	/** Number of bytes written so far. */
	get offset(): number {
		return this.length;
	}

	private reserve(size: number): void {
		const needed = this.length + size;

		if (needed <= this.buffer.length) {
			return;
		}

		let capacity = this.buffer.length * 2;

		while (capacity < needed) {
			capacity *= 2;
		}

		const next = new Uint8Array(capacity);

		next.set(this.buffer.subarray(0, this.length));
		this.buffer = next;
		this.view = new DataView(next.buffer);
	}

	/** Append raw bytes. */
	bytes(data: Uint8Array): this {
		this.reserve(data.length);
		this.buffer.set(data, this.length);
		this.length += data.length;

		return this;
	}

	/** Append an ASCII string (low 8 bits of each UTF-16 unit). */
	ascii(str: string): this {
		this.reserve(str.length);

		for (let i = 0; i < str.length; i++) {
			this.buffer[ this.length++ ] = str.charCodeAt(i) & 0xff;
		}

		return this;
	}

	/** Append a 4-character table tag. */
	tag(str: string): this {
		if (str.length !== 4) {
			throw new Error(`Table tag must be exactly 4 characters, got "${str}"`);
		}

		return this.ascii(str);
	}

	uint8(value: number): this {
		this.reserve(1);
		this.view.setUint8(this.length, value & 0xff);
		this.length += 1;

		return this;
	}

	int8(value: number): this {
		this.reserve(1);
		this.view.setInt8(this.length, checkRange(value, -0x80, 0x7f, "int8"));
		this.length += 1;

		return this;
	}

	uint16(value: number): this {
		this.reserve(2);
		this.view.setUint16(
			this.length,
			checkRange(value, 0, 0xffff, "uint16")
		);
		this.length += 2;

		return this;
	}

	int16(value: number): this {
		this.reserve(2);
		this.view.setInt16(
			this.length,
			checkRange(value, -0x8000, 0x7fff, "int16")
		);
		this.length += 2;

		return this;
	}

	uint32(value: number): this {
		this.reserve(4);
		this.view.setUint32(
			this.length,
			checkRange(value, 0, 0xffffffff, "uint32")
		);
		this.length += 4;

		return this;
	}

	int32(value: number): this {
		this.reserve(4);
		this.view.setInt32(
			this.length,
			checkRange(value, -0x80000000, 0x7fffffff, "int32")
		);
		this.length += 4;

		return this;
	}

	/** 16.16 fixed-point number. */
	fixed(value: number): this {
		return this.int32(Math.round(value * 0x10000));
	}

	/** WOFF2 `UIntBase128` variable-length integer. */
	uintBase128(value: number): this {
		checkRange(value, 0, 0xffffffff, "UIntBase128");

		const parts: number[] = [];

		do {
			parts.push(value % 128);
			value = Math.floor(value / 128);
		} while (value > 0);

		for (let i = parts.length - 1; i >= 0; i--) {
			this.uint8(parts[ i ] | (i === 0 ? 0 : 0x80));
		}

		return this;
	}

	/** Pad with zero bytes up to the next multiple of `n`. */
	align(n = 4): this {
		const padding = (n - (this.length % n)) % n;

		for (let i = 0; i < padding; i++) {
			this.uint8(0);
		}

		return this;
	}

	/** Copy of the written bytes. */
	toBuffer(): Uint8Array {
		return this.buffer.slice(0, this.length);
	}
}

function checkRange(
	value: number,
	min: number,
	max: number,
	type: string
): number {
	if (!Number.isInteger(value) || value < min || value > max) {
		throw new RangeError(`Value ${value} does not fit in ${type} [${min}, ${max}]`);
	}

	return value;
}
