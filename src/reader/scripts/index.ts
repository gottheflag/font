/**
 * Copyright (c) Got The Flag (GTF)
 * SPDX-License-Identifier: Apache-2.0
 */

/*
 * Script plugins. Scripts without one go through the default shaper, which is
 * right for scripts whose characters map to glyphs one by one (Latin, Greek,
 * Cyrillic, Armenian, Georgian, CJK, ...).
 *
 * TODO: plugins still to write, roughly by number of readers:
 * - Indic (HarfBuzz's Indic shaper): Devanagari, Bengali, Tamil, Telugu,
 *   Gujarati, Kannada, Malayalam, Gurmukhi, Oriya. Reordering (pre-base
 *   matras such as ि), reph, conjuncts, the Indic feature stages.
 * - Universal Shaping Engine (USE): Sinhala, Tibetan, Javanese, Balinese and
 *   other Brahmic scripts; Khmer and Myanmar have their own shapers.
 * - Thai and Lao (sara am decomposition, mark fallback), Hangul jamo
 *   composition (precomposed syllables already work).
 * - Mongolian (vertical, joining) and Thaana (right to left, needs bidi).
 * Add the script to COMPLEX_SCRIPTS (layout/shaper/complex.ts) so `unshaped`
 * reports
 * it until its plugin exists.
 */

export { arabic } from "./arabic/index.js";
export { hebrew } from "./hebrew/index.js";
export { allScripts } from "./all.js";
