/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/** Lookup flag bits. */
export const RIGHT_TO_LEFT = 0x0001;
export const IGNORE_BASE_GLYPHS = 0x0002;
export const IGNORE_LIGATURES = 0x0004;
export const IGNORE_MARKS = 0x0008;
export const USE_MARK_FILTERING_SET = 0x0010;
export const MARK_ATTACHMENT_TYPE = 0xFF00;

/** GDEF glyph classes. */
export const BASE = 1;
export const LIGATURE = 2;
export const MARK = 3;
export const COMPONENT = 4;
