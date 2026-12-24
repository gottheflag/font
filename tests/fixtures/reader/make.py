"""
Builds the reader test fonts and their expected values with fontTools.

Run from this folder: `python3 make.py`. Needs fontTools; WOFF2 also needs the
`brotli` module. The fonts are tiny and hand-made to cover the formats'
corners: composites, implied points, CFF subroutines, hints, flex, seac,
collections, WOFF, WOFF2, variable fonts (gvar with inferred deltas on a
composite, avar, HVAR, MVAR, CFF2 blends), and Latin and Arabic fonts with
GSUB and GPOS features whose shaping is recorded from the system HarfBuzz.
"""

import json
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from fontTools.ttLib.ttCollection import TTCollection
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent
from fontTools.misc.psCharStrings import T2CharString
from fontTools.cffLib import SubrsIndex


class Record(BasePen):
    def __init__(self, glyphSet):
        super().__init__(glyphSet)
        self.value = []

    def _moveTo(self, p): self.value.append(["M", *p])
    def _lineTo(self, p): self.value.append(["L", *p])
    def _curveToOne(self, a, b, c): self.value.append(["C", *a, *b, *c])
    def _qCurveToOne(self, a, b): self.value.append(["Q", *a, *b])
    def _closePath(self): self.value.append(["Z"])


def names(fb, family, style):
    fb.setupNameTable({"familyName": family, "styleName": style, "copyright": "Test font"}, mac=True)


def truetype(family="Quad Test"):
    order = [".notdef", "space", "A", "O", "Aring", "ring", "B", "smile"]
    pen = TTGlyphPen(None)
    pen.moveTo((0, 0)); pen.lineTo((0, 700)); pen.lineTo((500, 700)); pen.lineTo((500, 0)); pen.closePath()
    notdef = pen.glyph()
    pen = TTGlyphPen(None)
    pen.moveTo((20, 0)); pen.lineTo((250, 700)); pen.lineTo((480, 0)); pen.closePath()
    pen.moveTo((150, 200)); pen.lineTo((350, 200)); pen.lineTo((250, 500)); pen.closePath()
    a = pen.glyph()
    # A contour of off-curve points only: the circle-ish "O".
    pen = TTGlyphPen(None)
    pen.qCurveTo((300, 0), (600, 350), (300, 700), (0, 350), None)
    pen.closePath()
    o = pen.glyph()
    # Starts with an off-curve point.
    pen = TTGlyphPen(None)
    pen.moveTo((100, 800)); pen.qCurveTo((250, 950), (400, 800)); pen.qCurveTo((250, 650), (100, 800)); pen.closePath()
    ring = pen.glyph()
    # Composite: A plus a scaled, shifted ring.
    aring = Glyph(); aring.numberOfContours = -1; aring.components = []
    c = GlyphComponent(); c.glyphName = "A"; c.x = 0; c.y = 0; c.flags = 0; aring.components.append(c)
    c = GlyphComponent(); c.glyphName = "ring"; c.x = 0; c.y = 20; c.flags = 0; c.transform = [[0.75, 0], [0, 0.75]]; aring.components.append(c)
    pen = TTGlyphPen(None)
    pen.moveTo((60, 0)); pen.lineTo((60, 700)); pen.qCurveTo((400, 700), (400, 350), (60, 350)); pen.qCurveTo((450, 350), (450, 0), (60, 0)); pen.closePath()
    b = pen.glyph()
    pen = TTGlyphPen(None)
    pen.moveTo((300, -100)); pen.lineTo((800, -100)); pen.lineTo((550, 300)); pen.closePath()
    smile = pen.glyph()
    glyphs = {".notdef": notdef, "space": Glyph(), "A": a, "O": o, "Aring": aring, "ring": ring, "B": b, "smile": smile}
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap({0x20: "space", 0x41: "A", 0x4F: "O", 0xC5: "Aring", 0x2DA: "ring", 0x42: "B", 0x1F600: "smile"})
    fb.setupGlyf(glyphs)
    metrics = {}
    for name in order:
        g = glyphs[name]
        metrics[name] = (600, getattr(g, "xMin", 0))
    # A left side bearing that disagrees with xMin: rasterizers shift B by 15.
    metrics["B"] = (600, 75)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=800, descent=-200)
    names(fb, family, "Regular")
    fb.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200, sCapHeight=700, sxHeight=500, usWeightClass=400)
    fb.setupPost()
    return fb.font


def cff():
    order = [".notdef", "A", "acute", "Aacute", "flexy", "hinted"]
    fb = FontBuilder(1000, isTTF=False)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap({0x41: "A", 0xB4: "acute", 0xC1: "Aacute", 0x46: "flexy", 0x48: "hinted"})
    programs = {
        ".notdef": [500, 0, 0, "rmoveto", 500, 700, -500, "hlineto", "endchar"],
        # Local subroutine 0 (biased -107) draws the A's outer path.
        "A": [600, 20, 0, "rmoveto", -107, "callsubr", "endchar"],
        # Global subroutine 0 draws the acute; hhcurveto and vvcurveto.
        "acute": [300, 100, 750, "rmoveto", -107, "callgsubr", "endchar"],
        # seac: base "A" (code 65), accent "acute" (code 194) moved by (150, 50).
        "Aacute": [600, 150, 50, 65, 194, "endchar"],
        "flexy": [600, 0, 0, "rmoveto", 100, 50, 100, 50, 100, 0, 100, -50, 100, -50, 100, 0, 50, "flex",
                  0, 300, "rlineto", -50, 30, 30, 50, -50, 30, 30, -50, 0, "hflex1", "endchar"],
        "hinted": [600, 0, 100, 600, 100, "hstemhm", 50, 60, "hintmask", b"\xc0", 50, 0, "rmoveto",
                   400, 600, -400, "hlineto", 10, 20, 30, 40, 50, 60, 70, 80, "hvcurveto",
                   20, 10, 30, 40, 20, "vvcurveto", "endchar"],
    }
    charstrings = {name: T2CharString(program=p) for name, p in programs.items()}
    fb.setupCFF("CubicTest-Regular", {"FullName": "Cubic Test Regular"}, charstrings, {})
    top = fb.font["CFF "].cff.topDictIndex[0]
    private = top.Private
    private.Subrs = SubrsIndex()
    private.Subrs.append(T2CharString(program=[230, 700, 230, -700, "rlineto", -460, 0, "rlineto", "return"], private=private))
    gsubrs = fb.font["CFF "].cff.GlobalSubrs
    gsubrs.append(T2CharString(program=[50, 20, 30, 40, 10, "hhcurveto", 10, 20, 30, 40, 50, "vvcurveto", "return"], private=private, globalSubrs=gsubrs))
    for cs in top.CharStrings.values():
        cs.private = private
        cs.globalSubrs = gsubrs
    fb.setupHorizontalMetrics({name: (programs[name][0], 0) for name in order})
    fb.setupHorizontalHeader(ascent=800, descent=-200)
    names(fb, "Cubic Test", "Regular")
    fb.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200, usWeightClass=700, fsSelection=0x21)
    fb.updateHead(macStyle=3)
    fb.setupPost(isFixedPitch=1, italicAngle=-12)
    return fb.font


def variable_masters(isTTF):
    """Two masters of the same glyphs: Light, and Bold (wider, taller ring)."""
    from fontTools.pens.t2CharStringPen import T2CharStringPen
    order = [".notdef", "A", "ring", "Aring"]
    masters = []
    for bold in (False, True):
        w = 80 if bold else 0
        fb = FontBuilder(1000, isTTF=isTTF)
        fb.setupGlyphOrder(order)
        fb.setupCharacterMap({0x41: "A", 0x2DA: "ring", 0xC5: "Aring"})
        def draw(pen, name):
            if name == ".notdef":
                pen.moveTo((0, 0)); pen.lineTo((0, 700)); pen.lineTo((500, 700)); pen.lineTo((500, 0)); pen.closePath()
            elif name == "A":
                pen.moveTo((20, 0)); pen.lineTo((250 + w / 2, 700)); pen.lineTo((480 + w, 0)); pen.closePath()
                pen.moveTo((150, 200)); pen.lineTo((350 + w, 200)); pen.lineTo((250 + w / 2, 500 - w)); pen.closePath()
            elif name == "ring":
                pen.moveTo((100, 800)); pen.qCurveTo((250, 950 + w), (400 + w, 800)) if isTTF else pen.curveTo((200, 900 + w), (300, 900 + w), (400 + w, 800))
                pen.qCurveTo((250, 650), (100, 800)) if isTTF else pen.curveTo((300, 700), (200, 700), (100, 800))
                pen.closePath()
        advances = {".notdef": 600, "A": 600 + w, "ring": 600, "Aring": 600 + w}
        if isTTF:
            glyphs = {}
            for name in order[:3]:
                pen = TTGlyphPen(None); draw(pen, name); glyphs[name] = pen.glyph()
            aring = Glyph(); aring.numberOfContours = -1; aring.components = []
            c = GlyphComponent(); c.glyphName = "A"; c.x = 0; c.y = 0; c.flags = 0; aring.components.append(c)
            c = GlyphComponent(); c.glyphName = "ring"; c.x = w; c.y = 20 + w; c.flags = 0; aring.components.append(c)
            glyphs["Aring"] = aring
            fb.setupGlyf(glyphs)
            fb.setupHorizontalMetrics({n: (advances[n], getattr(fb.font["glyf"][n], "xMin", 0)) for n in order})
        else:
            charstrings = {}
            for name in order:
                pen = T2CharStringPen(advances[name], None)
                if name == "Aring":
                    draw(pen, "A"); draw(TransformPenLike(pen, w, 20 + w), "ring")
                else:
                    draw(pen, name)
                charstrings[name] = pen.getCharString()
            fb.setupCFF("VarTest", {"FullName": "Var Test"}, charstrings, {})
            fb.setupHorizontalMetrics({n: (advances[n], 0) for n in order})
        fb.setupHorizontalHeader(ascent=800, descent=-200)
        names(fb, "Var Test", "Bold" if bold else "Light")
        fb.setupOS2(version=4, sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200, sCapHeight=700 + w, sxHeight=500, fsSelection=0x80)
        fb.setupPost()
        masters.append(fb.font)
    return masters


class TransformPenLike:
    """Offsets everything drawn by (dx, dy)."""
    def __init__(self, pen, dx, dy): self.pen, self.dx, self.dy = pen, dx, dy
    def _t(self, p): return (p[0] + self.dx, p[1] + self.dy)
    def moveTo(self, p): self.pen.moveTo(self._t(p))
    def lineTo(self, p): self.pen.lineTo(self._t(p))
    def curveTo(self, *ps): self.pen.curveTo(*map(self._t, ps))
    def qCurveTo(self, *ps): self.pen.qCurveTo(*map(self._t, ps))
    def closePath(self): self.pen.closePath()


def variable(isTTF, path):
    from fontTools.designspaceLib import DesignSpaceDocument, AxisDescriptor, SourceDescriptor, InstanceDescriptor
    from fontTools import varLib
    light, bold = variable_masters(isTTF)
    ext = ".ttf" if isTTF else ".otf"
    light.save("light" + ext); bold.save("bold" + ext)
    ds = DesignSpaceDocument()
    axis = AxisDescriptor(); axis.tag = "wght"; axis.name = "Weight"; axis.minimum = 300; axis.default = 300; axis.maximum = 700
    axis.map = [(300, 300), (500, 400), (700, 700)]  # avar: 500 sits a third of the way
    ds.addAxis(axis)
    for file, value in (("light" + ext, 300), ("bold" + ext, 700)):
        source = SourceDescriptor(); source.path = file; source.location = {"Weight": value}; ds.addSource(source)
    for name, value in (("Light", 300), ("Regular", 400), ("Bold", 700)):
        instance = InstanceDescriptor(); instance.styleName = name; instance.familyName = "Var Test"; instance.location = {"Weight": value}
        instance.postScriptFontName = "VarTest-" + name
        ds.addInstance(instance)
    font, _, _ = varLib.build(ds)
    font.save(path)
    import os
    os.remove("light" + ext); os.remove("bold" + ext)
    return TTFont(path)


def expected_at(font, locations):
    """
    Segments and advances at user locations. TrueType outlines are placed
    with their origin at the varied left phantom point, computed exactly;
    fontTools rounds that shift and skips it for composites.
    """
    from fontTools.misc.fixedTools import floatToFixedToFloat
    from fontTools.varLib.models import supportScalar
    from fontTools.varLib.iup import iup_delta
    from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates
    out = []
    for location in locations:
        norm = {k: floatToFixedToFloat(v, 14) for k, v in font.normalizeLocation(location).items()}
        gs = font.getGlyphSet(location=norm, normalized=True)
        glyphs = {}
        for name in font.getGlyphOrder():
            g = gs[name]
            rec = Record(gs)
            g.draw(rec)
            segments = rec.value
            if "glyf" in font:
                glyf = font["glyf"]
                coords, _ = glyf._getCoordinatesAndControls(name, gs.hMetrics, gs.vMetrics)
                variations = font["gvar"].variations.get(name, [])
                for var in variations:
                    scalar = supportScalar(norm, var.axes)
                    if not scalar:
                        continue
                    delta = var.coordinates
                    if None in delta:
                        original, control = glyf._getCoordinatesAndControls(name, gs.hMetrics, gs.vMetrics)
                        ends = control[1] if control[0] >= 1 else list(range(len(control[1])))
                        delta = iup_delta(delta, original, ends)
                    coords += GlyphCoordinates(delta) * scalar
                composite = glyf[name].isComposite()
                if variations:
                    _, offset = g._getGlyphAndOffset()
                else:
                    offset = gs.hMetrics[name][1] - getattr(glyf[name], "xMin", 0)
                shift = -coords[-4][0] - (0 if composite else offset)
                segments = [[s[0]] + [v + shift if i % 2 == 0 else v for i, v in enumerate(s[1:])] for s in segments]
            glyphs[name] = {"advance": g.width, "segments": segments}
        out.append({"location": location, "normalized": norm, "glyphs": glyphs})
    return out


def layout_font(path):
    """A font with GSUB and GPOS features to shape."""
    from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
    order = [".notdef", "space", "A", "V", "a", "a.sc", "f", "i", "i.trk", "f_i", "x", "x.alt", "acutecomb"]
    boxes = {"A": (20, 0, 580, 700), "V": (20, 0, 580, 700), "a": (40, 0, 460, 500), "a.sc": (40, 0, 460, 560),
             "f": (60, 0, 300, 720), "i": (60, 0, 160, 700), "i.trk": (60, 0, 160, 760), "f_i": (60, 0, 520, 720),
             "x": (30, 0, 470, 500), "x.alt": (30, -100, 470, 500), "acutecomb": (-150, 550, -50, 700)}
    glyphs = {}
    for name in order:
        pen = TTGlyphPen(None)
        if name in boxes:
            x0, y0, x1, y1 = boxes[name]
            pen.moveTo((x0, y0)); pen.lineTo((x0, y1)); pen.lineTo((x1, y1)); pen.lineTo((x1, y0)); pen.closePath()
        glyphs[name] = pen.glyph()
    advances = {name: 600 for name in order}
    advances.update({"space": 250, "f": 340, "i": 220, "i.trk": 220, "f_i": 560, "acutecomb": 0})
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap({0x20: "space", 0x41: "A", 0x56: "V", 0x61: "a", 0x66: "f", 0x69: "i", 0x78: "x", 0x301: "acutecomb"})
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (advances[n], getattr(fb.font["glyf"][n], "xMin", 0)) for n in order})
    fb.setupHorizontalHeader(ascent=800, descent=-200)
    names(fb, "Layout Test", "Regular")
    fb.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200)
    fb.setupPost()
    addOpenTypeFeaturesFromString(fb.font, """
        languagesystem DFLT dflt;
        languagesystem latn dflt;
        languagesystem latn TRK;
        @BASE = [A V a a.sc f i i.trk x x.alt space];
        table GDEF { GlyphClassDef @BASE, [f_i], [acutecomb], ; } GDEF;
        feature locl { script latn; language TRK; sub i by i.trk; } locl;
        feature liga { sub f i by f_i; } liga;
        feature smcp { sub a by a.sc; } smcp;
        feature calt { sub x' x by x.alt; } calt;
        feature kern { pos A V -80; pos V A -70; } kern;
        markClass acutecomb <anchor -100 500> @TOP;
        feature mark { pos base [A a a.sc x] <anchor 300 700> mark @TOP; pos base [f_i] <anchor 400 750> mark @TOP; } mark;
    """)
    fb.font.save(path)
    return TTFont(path)


def arabic_font(path):
    """A small Arabic font: positional forms, lam-alef, marks, cursive joins."""
    from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
    letters = {"beh": ["isol", "init", "medi", "fina"], "lam": ["isol", "init", "medi", "fina"], "alef": ["isol", "fina"]}
    order = [".notdef", "space", "parenleft", "parenright", "a", "fatha", "shadda", "lam_alef.isol", "lam_alef.fina"]
    for name, forms in letters.items():
        order += [name] + [name + "." + form for form in forms]
    order.append("tatweel")
    glyphs = {}
    advances = {}
    for name in order:
        pen = TTGlyphPen(None)
        if name not in (".notdef", "space"):
            top = 300 if name in ("fatha", "shadda") else 0
            width = 120 if name in ("fatha", "shadda") else 400
            x0 = -200 if top else 50
            pen.moveTo((x0, top)); pen.lineTo((x0, top + 200 + (40 if "init" in name else 0))); pen.lineTo((x0 + width, top + 200)); pen.lineTo((x0 + width, top)); pen.closePath()
        glyphs[name] = pen.glyph()
        advances[name] = 0 if name in ("fatha", "shadda") else 250 if name == "space" else 100 if name == "tatweel" else 500
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap({0x20: "space", 0x28: "parenleft", 0x29: "parenright", 0x61: "a", 0x628: "beh", 0x644: "lam", 0x627: "alef", 0x64E: "fatha", 0x651: "shadda", 0x640: "tatweel"})
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (advances[n], getattr(fb.font["glyf"][n], "xMin", 0)) for n in order})
    fb.setupHorizontalHeader(ascent=800, descent=-200)
    names(fb, "Arabic Test", "Regular")
    fb.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200)
    fb.setupPost()
    bases = " ".join(n for n in order if n not in (".notdef", "fatha", "shadda", "lam_alef.isol", "lam_alef.fina"))
    addOpenTypeFeaturesFromString(fb.font, f"""
        languagesystem DFLT dflt;
        languagesystem arab dflt;
        table GDEF {{ GlyphClassDef [{bases}], [lam_alef.isol lam_alef.fina], [fatha shadda], ; }} GDEF;
        feature isol {{ sub beh by beh.isol; sub lam by lam.isol; sub alef by alef.isol; }} isol;
        feature fina {{ sub beh by beh.fina; sub lam by lam.fina; sub alef by alef.fina; }} fina;
        feature medi {{ sub beh by beh.medi; sub lam by lam.medi; }} medi;
        feature init {{ sub beh by beh.init; sub lam by lam.init; }} init;
        feature rlig {{ lookupflag IgnoreMarks; sub lam.init alef.fina by lam_alef.isol; sub lam.medi alef.fina by lam_alef.fina; }} rlig;
        feature curs {{ lookupflag IgnoreMarks RightToLeft;
            pos cursive [beh.init beh.medi lam.init lam.medi] <anchor NULL> <anchor 0 60>;
            pos cursive [beh.medi lam.medi] <anchor 500 0> <anchor 0 60>;
            pos cursive [beh.fina lam.fina alef.fina lam_alef.fina] <anchor 500 0> <anchor NULL>;
        }} curs;
        markClass fatha <anchor 0 300> @TOP;
        markClass shadda <anchor 0 300> @TOP;
        feature mark {{ pos base [{bases}] <anchor 250 520> mark @TOP; pos ligature [lam_alef.isol lam_alef.fina] <anchor 350 520> mark @TOP ligComponent <anchor 120 520> mark @TOP; }} mark;
        feature mkmk {{ pos mark shadda <anchor 0 520> mark @TOP; }} mkmk;
    """)
    fb.font.save(path)


def harfbuzz(path, text, features=(), language=None):
    """Shape with the system HarfBuzz: [glyph, cluster, x advance, x offset, y offset]."""
    import ctypes as C
    hb = C.CDLL("libharfbuzz.so.0")
    class Info(C.Structure): _fields_ = [("codepoint", C.c_uint32), ("mask", C.c_uint32), ("cluster", C.c_uint32), ("v1", C.c_uint32), ("v2", C.c_uint32)]
    class Pos(C.Structure): _fields_ = [("xa", C.c_int32), ("ya", C.c_int32), ("xo", C.c_int32), ("yo", C.c_int32), ("v", C.c_uint32)]
    class Feature(C.Structure): _fields_ = [("tag", C.c_uint32), ("value", C.c_uint32), ("start", C.c_uint), ("end", C.c_uint)]
    for name, res, args in (("hb_blob_create_from_file", C.c_void_p, [C.c_char_p]), ("hb_face_create", C.c_void_p, [C.c_void_p, C.c_uint]),
                            ("hb_font_create", C.c_void_p, [C.c_void_p]), ("hb_buffer_create", C.c_void_p, []),
                            ("hb_buffer_get_glyph_infos", C.POINTER(Info), [C.c_void_p, C.POINTER(C.c_uint)]),
                            ("hb_buffer_get_glyph_positions", C.POINTER(Pos), [C.c_void_p, C.c_void_p]),
                            ("hb_language_from_string", C.c_void_p, [C.c_char_p, C.c_int])):
        getattr(hb, name).restype = res; getattr(hb, name).argtypes = args
    hb.hb_buffer_add_utf16.argtypes = [C.c_void_p, C.POINTER(C.c_uint16), C.c_int, C.c_uint, C.c_int]
    hb.hb_shape.argtypes = [C.c_void_p, C.c_void_p, C.POINTER(Feature), C.c_uint]
    hb.hb_buffer_guess_segment_properties.argtypes = [C.c_void_p]
    hb.hb_buffer_set_language.argtypes = [C.c_void_p, C.c_void_p]
    hb.hb_feature_from_string.argtypes = [C.c_char_p, C.c_int, C.POINTER(Feature)]
    font = hb.hb_font_create(hb.hb_face_create(hb.hb_blob_create_from_file(path.encode()), 0))
    buf = hb.hb_buffer_create()
    units = text.encode("utf-16-le")
    arr = (C.c_uint16 * (len(units) // 2)).from_buffer_copy(units)
    hb.hb_buffer_add_utf16(buf, arr, len(arr), 0, len(arr))
    if language:
        hb.hb_buffer_set_language(buf, hb.hb_language_from_string(language.encode(), -1))
    hb.hb_buffer_guess_segment_properties(buf)
    feats = (Feature * max(1, len(features)))()
    for i, f in enumerate(features):
        hb.hb_feature_from_string(f.encode(), -1, C.byref(feats[i]))
    hb.hb_shape(font, buf, feats, len(features))
    n = C.c_uint()
    infos = hb.hb_buffer_get_glyph_infos(buf, C.byref(n))
    pos = hb.hb_buffer_get_glyph_positions(buf, None)
    return [[infos[i].codepoint, infos[i].cluster, pos[i].xa, pos[i].xo, pos[i].yo] for i in range(n.value)]


def expected(font):
    gs = font.getGlyphSet()
    hmtx = font["hmtx"]
    out = {"glyphCount": len(font.getGlyphOrder()), "unitsPerEm": font["head"].unitsPerEm, "glyphs": {}}
    for gid, name in enumerate(font.getGlyphOrder()):
        rec = Record(gs)
        gs[name].draw(rec)
        out["glyphs"][name] = {"id": gid, "advance": hmtx[name][0], "lsb": hmtx[name][1], "segments": rec.value}
    out["cmap"] = {str(k): font.getGlyphID(v) for k, v in font.getBestCmap().items()}
    return out


def save(font, path):
    font.save(path)
    return TTFont(path)


if __name__ == "__main__":
    results = {}
    tt = save(truetype(), "quad.ttf")
    results["quad.ttf"] = expected(tt)
    ps = save(cff(), "cubic.otf")
    results["cubic.otf"] = expected(ps)
    # Collection of two fonts sharing nothing but their structure.
    collection = TTCollection()
    collection.fonts = [TTFont("quad.ttf"), TTFont("cubic.otf")]
    collection.save("pair.ttc")
    font = TTFont("quad.ttf"); font.flavor = "woff"; font.save("quad.woff")
    from fontTools.ttLib.woff2 import compress
    compress("quad.ttf", "quad.woff2", transform_tables={"glyf", "loca", "hmtx"})
    locations = [{"wght": 300}, {"wght": 500}, {"wght": 700}, {"wght": 620}]
    results["variable.ttf"] = expected_at(variable(True, "variable.ttf"), locations)
    results["variable.otf"] = expected_at(variable(False, "variable.otf"), locations)
    layout_font("layout.ttf")
    results["layout.ttf"] = [
        {"text": text, "features": features, "language": language, "glyphs": harfbuzz("layout.ttf", text, features, language)}
        for text, features, language in (
            ("AVA fix", [], None), ("AVA fix", ["-kern", "-liga"], None), ("xxx a", ["smcp"], None),
            ("fi", [], "tr"), ("a\u0301 A\u0301 fi\u0301", [], None), ("x\u0301x", [], None),
            ("line one\nAV", [], None),
        )
    ]
    arabic_font("arabic.ttf")
    results["arabic.ttf"] = [
        {"text": text, "features": [], "language": None, "glyphs": harfbuzz("arabic.ttf", text)}
        for text in ("بب", "ببب", "ب ب", "لا", "بلا", "بلل", "بَّب", "بَّلا", "(بب)")
    ]
    json.dump(results, open("expected.json", "w"), indent="\t")
