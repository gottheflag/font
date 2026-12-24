/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Sequential big-endian reader over a `DataView`.
 *
 * @remarks
 * Reads past the end throw a `RangeError` from the `DataView`, which the
 * callers turn into a clear "malformed table" error where it matters.
 */
export class Cursor {
	/** Current byte offset inside {@link Cursor.view}. */
	offset: number;

	constructor(readonly view: DataView, offset = 0) {
		this.offset = offset;
	}

	u8(): number {
		const value = this.view.getUint8(this.offset);

		this.offset += 1;

		return value;
	}

	i8(): number {
		const value = this.view.getInt8(this.offset);

		this.offset += 1;

		return value;
	}

	u16(): number {
		const value = this.view.getUint16(this.offset);

		this.offset += 2;

		return value;
	}

	i16(): number {
		const value = this.view.getInt16(this.offset);

		this.offset += 2;

		return value;
	}

	u24(): number {
		const value = (this.view.getUint8(this.offset) << 16)
			| this.view.getUint16(this.offset + 1);

		this.offset += 3;

		return value;
	}

	u32(): number {
		const value = this.view.getUint32(this.offset);

		this.offset += 4;

		return value;
	}

	i32(): number {
		const value = this.view.getInt32(this.offset);

		this.offset += 4;

		return value;
	}

	/** 16.16 fixed-point number. */
	fixed(): number {
		return this.i32() / 65536;
	}

	/** 2.14 fixed-point number. */
	f2dot14(): number {
		return this.i16() / 16384;
	}

	/** Four-character table or feature tag. */
	tag(): string {
		return String.fromCharCode(this.u8(), this.u8(), this.u8(), this.u8());
	}

	skip(bytes: number): this {
		this.offset += bytes;

		return this;
	}
}
