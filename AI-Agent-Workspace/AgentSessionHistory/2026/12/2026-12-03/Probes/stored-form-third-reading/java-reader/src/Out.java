/** Writes a checked scan's text form (section 8) or graph (section 5) to a sink, decoding facts as it goes. */
final class Out {
    static final String[] REASONS = {"program", "command", "module", "opening", "tooling", "declared"};
    static final String[] ROLES = {"Returns", "Extends", "Implements", "Constraints", "Parameters"};
    static final String[] EDGE_KINDS = {"returns", "extends", "implements", "constraint", "parameter"};
    static final byte[] RE_EXPORT = Utf8.bytes("re-export"), TYPE_ONLY = Utf8.bytes("type-only"),
            CONTRACT = Utf8.bytes("contract"), CONFIGURATION = Utf8.bytes("configuration");

    final Scan s;
    final Sink k;

    Out(Scan s, Sink k) { this.s = s; this.k = k; }

    void str(int sid) { k.str(s.sb(sid), s.so(sid), s.sl(sid)); }

    void member(String name, int sid) { k.ascii(",\"" + name + "\":"); str(sid); }

    Cur rec(int fi) {
        byte[] sec = s.recSecs.get(fi / 256);
        return new Cur(sec, s.recOff[fi], sec.length, "records");
    }

    // ---------------- the text form ----------------
    void text() {
        k.ascii("[null,\"format\",\"fact-pack\",1]\n[null,\"location\",");
        k.str(s.root); k.raw(','); k.str(s.base); k.raw(','); k.str(s.ext);
        k.ascii("]\n[null,\"scanner\",");
        k.str(s.scanner);
        k.ascii("]\n");
        for (int i = 0; i < s.loReason.size(); i++) {
            k.ascii("[null,\"left-out\",");
            k.str(s.loReason.get(i)); k.raw(','); k.num(s.loNum.get(i)); k.raw(','); k.str(s.loDetail.get(i));
            k.ascii("]\n");
        }
        for (int fi = 0; fi < s.nFiles; fi++) fileText(fi);
        k.ascii("[null,\"end\",");
        k.num(s.nFiles);
        k.ascii("]\n");
    }

    int ps;

    void open(String kind) { k.raw('['); str(ps); k.ascii(",\"" + kind + "\","); }

    void list(Cur c) { // list(sid)
        int n = c.uv();
        k.raw('[');
        for (int i = 0; i < n; i++) { if (i > 0) k.raw(','); str(c.uv()); }
        k.raw(']');
    }

    static void skipEntry(Cur c) {
        c.uv();
        int em = c.uv();
        if ((em & 1) != 0) c.uv();
        if ((em & 2) != 0) c.uv();
        if ((em & 4) != 0) c.uv();
        if ((em & 8) != 0) { c.uv(); c.uv(); }
    }

    static void skipTypes(Cur c) {
        int n = c.uv();
        for (int i = 0; i < n; i++) { c.uv(); if ((c.uv() & 1) != 0) c.uv(); }
    }

    static void skipList(Cur c) { int n = c.uv(); for (int i = 0; i < n; i++) c.uv(); }

    static void skipSymbol(Cur c) {
        c.uv();
        int sm = c.uv();
        if ((sm & 1) != 0) c.uv();
        c.uv();
        skipList(c);
        if ((sm & 2) != 0) { c.uv(); c.uv(); }
        int nr = c.uv();
        for (int i = 0; i < nr; i++) {
            if (c.uv() == 4) { int np = c.uv(); for (int j = 0; j < np; j++) { c.uv(); skipTypes(c); } }
            else skipTypes(c);
        }
        int nsec = c.uv();
        for (int i = 0; i < nsec; i++) { c.uv(); skipList(c); }
        int nd = c.uv();
        for (int i = 0; i < nd; i++) {
            c.uv();
            int dm = c.uv();
            if ((dm & 8) != 0) c.uv();
            if ((dm & 1) != 0) c.uv();
        }
    }

    void fileText(int fi) {
        Cur c = rec(fi);
        ps = c.uv();
        long layer = c.uvl();
        int fm = c.uv();
        int arch = (fm & 1) != 0 ? c.uv() : -1;
        int entriesAt = c.pos;
        int ne = c.uv();
        for (int i = 0; i < ne; i++) skipEntry(c);
        int gen = (fm & 2) != 0 ? c.uv() : -1;
        int auth = c.uv();
        open("file");
        k.num(layer);
        k.raw(',');
        if (arch >= 0) str(arch); else k.ascii("null");
        k.raw(',');
        if (gen >= 0) str(gen); else k.ascii("null");
        k.ascii("]\n");
        open("authored");
        str(auth);
        k.ascii("]\n");
        Cur e = new Cur(c.b, entriesAt, c.end, "records");
        e.uv();
        for (int i = 0; i < ne; i++) {
            open("entry");
            k.ascii("{\"reason\":\"" + REASONS[e.uv()] + "\"");
            int em = e.uv();
            if ((em & 1) != 0) {
                k.ascii(",\"symbol\":{\"name\":");
                str(e.uv());
                if ((em & 2) != 0) member("link", e.uv());
                k.raw('}');
            }
            if ((em & 4) != 0) member("command", e.uv());
            if ((em & 8) != 0) {
                k.ascii(",\"declarer\":{\"label\":");
                str(e.uv());
                member("link", e.uv());
                k.raw('}');
            }
            k.ascii("}]\n");
        }
        int ns = c.uv();
        for (int i = 0; i < ns; i++) {
            open("symbol");
            symbolText(c);
            k.ascii("]\n");
        }
        int nd = c.uv();
        for (int i = 0; i < nd; i++) {
            open("dependency");
            k.ascii("{\"label\":");
            str(c.uv());
            int dm = c.uv();
            if ((dm & 1) != 0) member("link", c.uv());
            if ((dm & 8) != 0) { k.ascii(",\"symbols\":"); list(c); }
            k.ascii(",\"qualifiers\":");
            list(c);
            k.ascii("}]\n");
        }
        if ((fm & 4) != 0) {
            open("cited-by");
            int n = c.uv();
            k.raw('[');
            for (int i = 0; i < n; i++) {
                if (i > 0) k.raw(',');
                k.ascii("{\"label\":");
                str(c.uv());
                member("link", c.uv());
                k.raw('}');
            }
            k.ascii("]]\n");
        }
        if ((fm & 8) != 0) {
            open("re-exports");
            int n = c.uv();
            k.raw('[');
            for (int i = 0; i < n; i++) {
                if (i > 0) k.raw(',');
                k.ascii("{\"name\":");
                str(c.uv());
                int rm = c.uv();
                if ((rm & 1) != 0) member("slug", c.uv());
                if ((rm & 2) != 0) {
                    k.ascii(",\"from\":{\"label\":");
                    str(c.uv());
                    member("link", c.uv());
                    k.raw('}');
                }
                k.ascii(",\"flags\":");
                list(c);
                k.raw('}');
            }
            k.ascii("]]\n");
        }
    }

    void typesText(Cur c) {
        int n = c.uv();
        k.raw('[');
        for (int i = 0; i < n; i++) {
            if (i > 0) k.raw(',');
            k.ascii("{\"name\":");
            str(c.uv());
            int tm = c.uv();
            if ((tm & 1) != 0) member("link", c.uv());
            if ((tm & 8) != 0) k.ascii(",\"array\":true");
            if ((tm & 16) != 0) k.ascii(",\"promise\":true");
            k.raw('}');
        }
        k.raw(']');
    }

    void symbolText(Cur c) {
        k.ascii("{\"name\":");
        str(c.uv());
        int sm = c.uv();
        if ((sm & 1) != 0) member("slug", c.uv());
        member("kind", c.uv());
        k.ascii(",\"flags\":");
        list(c);
        if ((sm & 2) != 0) {
            k.ascii(",\"source\":{\"path\":");
            str(c.uv());
            k.ascii(",\"line\":");
            k.num(c.uvl());
            k.raw('}');
        }
        k.ascii(",\"references\":[");
        int nr = c.uv();
        for (int i = 0; i < nr; i++) {
            if (i > 0) k.raw(',');
            int role = c.uv();
            k.ascii("{\"role\":\"" + ROLES[role] + "\",");
            if (role == 4) {
                k.ascii("\"parameters\":[");
                int np = c.uv();
                for (int j = 0; j < np; j++) {
                    if (j > 0) k.raw(',');
                    k.ascii("{\"name\":");
                    str(c.uv());
                    k.ascii(",\"types\":");
                    typesText(c);
                    k.raw('}');
                }
                k.raw(']');
            } else {
                k.ascii("\"types\":");
                typesText(c);
            }
            k.raw('}');
        }
        k.ascii("],\"sections\":[");
        int nsec = c.uv();
        for (int i = 0; i < nsec; i++) {
            if (i > 0) k.raw(',');
            k.ascii("{\"title\":");
            str(c.uv());
            k.ascii(",\"body\":");
            list(c);
            k.raw('}');
        }
        k.ascii("],\"documentation\":[");
        int nd = c.uv();
        for (int i = 0; i < nd; i++) {
            if (i > 0) k.raw(',');
            k.ascii("{\"name\":");
            str(c.uv());
            int dm = c.uv();
            if ((dm & 8) != 0) member("element", c.uv());
            if ((dm & 1) != 0) member("link", c.uv());
            k.raw('}');
        }
        k.ascii("]}");
    }

    // ---------------- the graph ----------------
    void graph() {
        k.ascii("{\"files\":[");
        for (int fi = 0; fi < s.nFiles; fi++) {
            if (fi > 0) k.raw(',');
            fileGraph(fi);
        }
        k.ascii("]}\n");
    }

    boolean firstItem;

    void sep() { if (!firstItem) k.raw(','); firstItem = false; }

    void pathList(String name, int[] start, int[] t, int fi) {
        k.ascii(",\"" + name + "\":[");
        for (int q = start[fi]; q < start[fi + 1]; q++) {
            if (q > start[fi]) k.raw(',');
            k.str(s.paths[t[q]]);
        }
        k.raw(']');
    }

    /** link, to and toSymbol of an edge or documentation item. */
    int linkMembers(int linkSid) {
        LinkEngine.Info li = s.info(linkSid);
        int t = s.eng.resolve(li);
        member("link", linkSid);
        if (t >= 0) {
            k.ascii(",\"to\":");
            k.str(s.paths[t]);
            if (li.anchor != null) { k.ascii(",\"toSymbol\":"); k.str(li.anchor); }
        }
        return t;
    }

    void fileGraph(int fi) {
        s.eng.beginFile(fi);
        Cur c = rec(fi);
        int ps = c.uv();
        k.ascii("{\"path\":");
        str(ps);
        k.ascii(",\"document\":\"");
        if (s.root.length > 0) { k.strBody(s.root, 0, s.root.length); k.raw('/'); }
        if (s.base.length > 0) { k.strBody(s.base, 0, s.base.length); k.raw('/'); }
        k.strBody(s.sb(ps), s.so(ps), s.sl(ps));
        k.strBody(s.ext, 0, s.ext.length);
        k.ascii("\",\"edges\":[");
        firstItem = true;
        c.uv();
        int fm = c.uv();
        if ((fm & 1) != 0) c.uv();
        int ne = c.uv();
        for (int i = 0; i < ne; i++) skipEntry(c);
        if ((fm & 2) != 0) c.uv();
        c.uv();
        int symbolsAt = c.pos;
        int ns = c.uv();
        for (int i = 0; i < ns; i++) skipSymbol(c);
        // every dependency, in order
        int nd = c.uv();
        for (int i = 0; i < nd; i++) {
            int label = c.uv();
            int dm = c.uv();
            int link = (dm & 1) != 0 ? c.uv() : -1;
            if ((dm & 8) != 0) skipList(c);
            int nq = c.uv();
            boolean reExport = false, typeOnly = false;
            byte[] basis = null;
            for (int q = 0; q < nq; q++) {
                int x = c.uv();
                if (s.strEq(x, RE_EXPORT)) reExport = true;
                else if (s.strEq(x, TYPE_ONLY)) typeOnly = true;
                else if (basis == null && s.strEq(x, CONTRACT)) basis = CONTRACT;
                else if (basis == null && s.strEq(x, CONFIGURATION)) basis = CONFIGURATION;
            }
            sep();
            k.ascii("{\"kind\":\"" + (reExport ? "re-export" : "import") + "\"");
            member("label", label);
            if (link >= 0) linkMembers(link);
            if (typeOnly) k.ascii(",\"typeOnly\":true");
            if (basis != null) { k.ascii(",\"basis\":"); k.str(basis); }
            k.raw('}');
        }
        // then each symbol's references' types that have a link
        Cur y = new Cur(c.b, symbolsAt, c.end, "records");
        ns = y.uv();
        for (int i = 0; i < ns; i++) {
            y.uv();
            int sm = y.uv();
            int slug = (sm & 1) != 0 ? y.uv() : -1;
            y.uv();
            skipList(y);
            if ((sm & 2) != 0) { y.uv(); y.uv(); }
            int nr = y.uv();
            for (int r = 0; r < nr; r++) {
                int role = y.uv();
                if (role == 4) {
                    int np = y.uv();
                    for (int p = 0; p < np; p++) { int pn = y.uv(); typeEdges(y, role, slug, pn); }
                } else typeEdges(y, role, slug, -1);
            }
            int nsec = y.uv();
            for (int q = 0; q < nsec; q++) { y.uv(); skipList(y); }
            int ndr = y.uv();
            for (int q = 0; q < ndr; q++) { y.uv(); int dm = y.uv(); if ((dm & 8) != 0) y.uv(); if ((dm & 1) != 0) y.uv(); }
        }
        k.raw(']');
        pathList("outbound", s.wStart, s.wT, fi);
        pathList("inbound", s.inStart, s.inT, fi);
        // documentation
        y = new Cur(c.b, symbolsAt, c.end, "records");
        ns = y.uv();
        boolean any = false;
        for (int i = 0; i < ns; i++) {
            y.uv();
            int sm = y.uv();
            int slug = (sm & 1) != 0 ? y.uv() : -1;
            y.uv();
            skipList(y);
            if ((sm & 2) != 0) { y.uv(); y.uv(); }
            int nr = y.uv();
            for (int r = 0; r < nr; r++) {
                if (y.uv() == 4) { int np = y.uv(); for (int p = 0; p < np; p++) { y.uv(); skipTypes(y); } }
                else skipTypes(y);
            }
            int nsec = y.uv();
            for (int q = 0; q < nsec; q++) { y.uv(); skipList(y); }
            int ndr = y.uv();
            for (int q = 0; q < ndr; q++) {
                int name = y.uv();
                int dm = y.uv();
                int el = (dm & 8) != 0 ? y.uv() : -1;
                if ((dm & 1) == 0) continue;
                int link = y.uv();
                LinkEngine.Info li = s.info(link);
                int t = s.eng.resolve(li);
                if (t < 0) continue;
                k.ascii(any ? "," : ",\"documentation\":[");
                any = true;
                k.ascii("{\"label\":");
                str(name);
                member("link", link);
                k.ascii(",\"to\":");
                k.str(s.paths[t]);
                if (el >= 0) member("element", el);
                if (li.anchor != null) { k.ascii(",\"toSymbol\":"); k.str(li.anchor); }
                if (slug >= 0) member("from", slug);
                k.raw('}');
            }
        }
        if (any) k.raw(']');
        if (s.dbStart[fi + 1] > s.dbStart[fi]) pathList("documentedBy", s.dbStart, s.dbT, fi);
        k.raw('}');
    }

    void typeEdges(Cur y, int role, int slug, int param) {
        int n = y.uv();
        for (int i = 0; i < n; i++) {
            int name = y.uv();
            int tm = y.uv();
            if ((tm & 1) == 0) continue;
            int link = y.uv();
            sep();
            k.ascii("{\"kind\":\"" + EDGE_KINDS[role] + "\"");
            member("label", name);
            linkMembers(link);
            if (slug >= 0) member("from", slug);
            if (param >= 0) member("parameter", param);
            k.raw('}');
        }
    }
}
