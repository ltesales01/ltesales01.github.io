// LTE ACCOUNTS: makes the PDF, Excel and ZIP files, and the stamp on a visit photo, inside the browser. No account data is kept here.
var LTE = (function () {
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], VISITS = ['visit', 'due', 'late'];
  var STATUS = { late: 'Visit period ended', due: 'Visit now', visit: 'To visit', proof: 'Send photo proof', review: 'Waiting for approval', over: '3 months passed', check: 'Add quotation date', done: 'Visit approved', quoted: 'Quoted, protected', sold: 'Sold, protected', none: 'No visit rule' };
  function isD(v) { return /^\d{4}-\d\d-\d\d$/.test(v || '') && !isNaN(new Date(v + 'T00:00:00Z')); }
  function long(d) { return isD(d) ? MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8)) + ', ' + d.slice(0, 4) : d; }
  function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  function byCo(a, b) { return cmp(a.company.toUpperCase(), b.company.toUpperCase()); }
  function uniq(l) { return l.filter(function (x, i) { return l.indexOf(x) === i; }); }
  function fileName(s) { return s.replace(/[\\\/:*?"<>|]/g, ' '); }
  function utf8(s) { return new TextEncoder().encode(s); }
  function join(parts) { var n = parts.reduce(function (a, p) { return a + p.length; }, 0), o = new Uint8Array(n), i = 0; parts.forEach(function (p) { o.set(p, i); i += p.length; }); return o; }
  function press(bytes, kind) { return new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream(kind))).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  var canPress = false; try { new CompressionStream('deflate-raw'); canPress = true; } catch (e) { }

  /* ---------- ZIP, also used for Excel files ---------- */
  var CRC = null;
  function crc(b) { if (!CRC) { CRC = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c; } } var r = -1; for (var i = 0; i < b.length; i++) r = CRC[(r ^ b[i]) & 255] ^ (r >>> 8); return (r ^ -1) >>> 0; }
  function le(l) { var o = []; l.forEach(function (x) { for (var i = 0; i < x[1]; i++) o.push((x[0] / Math.pow(256, i)) & 255); }); return new Uint8Array(o); }
  function zip(files) { // [[name, bytes], ...]
    return Promise.all(files.map(function (f) { return canPress ? press(f[1], 'deflate-raw') : f[1]; })).then(function (small) {
      var out = [], dir = [], at = 0, d = new Date(), date = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate(), time = d.getHours() << 11 | d.getMinutes() << 5;
      files.forEach(function (f, i) {
        var n = utf8(f[0]), h = [[20, 2], [0x800, 2], [canPress ? 8 : 0, 2], [time, 2], [date, 2], [crc(f[1]), 4], [small[i].length, 4], [f[1].length, 4], [n.length, 2], [0, 2]], a = join([le([[0x04034b50, 4]].concat(h)), n, small[i]]);
        dir.push(join([le([[0x02014b50, 4], [20, 2]].concat(h, [[0, 2], [0, 2], [0, 2], [0, 4], [at, 4]])), n])); out.push(a); at += a.length;
      });
      var c = join(dir); return join(out.concat(c, le([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [c.length, 4], [at, 4], [0, 2]])));
    });
  }

  /* ---------- PDF on the company letterhead ---------- */
  // Letter size, 612 x 792 points. y is measured from the top. Free area between the letterhead lines: 100 to 706.
  var L = 42, RIGHT = 570, TOP = 104, END = 690, BLACK = '0.09 0.1 0.11', RED = '0.85 0.09 0.11', WHITE = '1 1 1', GREY = '0.3 0.32 0.35';
  var W = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  var B = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
  var CP = {}; '\u20ac\u0081\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u008d\u017d\u008f\u0090\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u009d\u017e\u0178'.split('').forEach(function (c, i) { CP[c] = 128 + i; });
  function hex(s) { var o = ''; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i), v = c < 128 || (c > 159 && c < 256) ? c : CP[s[i]] || 63; o += (v < 16 ? '0' : '') + v.toString(16).toUpperCase(); } return o; }
  function charW(c, bold) { var n = c.charCodeAt(0); if (n < 32 || n > 126) { var d = c.normalize('NFD').charCodeAt(0); n = d > 31 && d < 127 ? d : c === '\u2014' || c === '\u2026' ? 64 : 110; } return (bold ? B : W)[n - 32]; }
  function width(s, size, bold) { var w = 0; for (var i = 0; i < s.length; i++) w += charW(s[i], bold); return w * size / 1000; }
  function N(d) { return String(Math.round(d * 100) / 100); }
  function wrap(s, w0, size, bold, most) {
    var r = [];
    (s || '').replace(/\r/g, '').split('\n').forEach(function (para) {
      var line = '';
      para.split(/[ \t\u00a0]+/).filter(Boolean).forEach(function (w) {
        if (line !== '' && width(line + ' ' + w, size, bold) <= w0) { line += ' ' + w; return; }
        if (line !== '') { r.push(line); line = ''; }
        while (width(w, size, bold) > w0) { var n = w.length - 1; while (n > 1 && width(w.slice(0, n), size, bold) > w0) n--; r.push(w.slice(0, n)); w = w.slice(n); } // a word longer than the column
        line = w;
      });
      if (line !== '') r.push(line);
    });
    return r.length > most ? r.slice(0, most - 1).concat('(more in Excel)') : r;
  }
  function Pdf(paper, foot) { this.paper = paper; this.foot = foot; this.pages = []; this.page(); }
  Pdf.prototype = {
    page: function () { this.pages.push(this.p = []); this.y = TOP; },
    text: function (x, top, s, size, bold, color) { if (s !== '') this.p.push('BT ' + color + ' rg /F' + (bold ? 2 : 1) + ' ' + N(size) + ' Tf ' + N(x) + ' ' + N(792 - top - size * 0.78) + ' Td <' + hex(s) + '> Tj ET\n'); },
    box: function (x, top, w, h, color) { this.p.push(color + ' rg ' + N(x) + ' ' + N(792 - top - h) + ' ' + N(w) + ' ' + N(h) + ' re f\n'); },
    line: function (s, size, bold, color, down) { this.text(L, this.y, s, size, bold, color); this.y += down; },
    // head row in red, repeated on every page. align: 'l' or 'c' for each column
    table: function (head, w, align, rows, size, bold, totalRow) {
      var t = this, pad = 3, lh = size * 1.22, sum = w.reduce(function (a, b) { return a + b; }, 0), hl = head.map(function (h, i) { return wrap(h, w[i] - 2 * pad, size, true, 3); }), most = function (l) { return Math.max.apply(null, l.map(function (x) { return x.length; })); }, hh = most(hl) * lh + 7;
      var cell = function (lines, x, top, cw, b, color, al) { lines.forEach(function (s, i) { t.text(al === 'c' ? x + (cw - width(s, size, b)) / 2 : x + pad, top + i * lh, s, size, b, color); }); };
      var drawHead = function () { t.box(L, t.y, sum, hh, RED); var x = L; hl.forEach(function (l, i) { cell(l, x, t.y + 3.5, w[i], true, WHITE, align[i]); x += w[i]; }); t.y += hh; };
      if (t.y + hh + 30 > END) t.page(); drawHead();
      rows.forEach(function (row, k) {
        var total = totalRow && k === rows.length - 1, cl = row.map(function (c, i) { return wrap(c, w[i] - 2 * pad, size, bold[i] || total, 22); }), h = Math.max(1, most(cl)) * lh + 6;
        if (t.y + h > END) { t.page(); drawHead(); }
        var x = L; cl.forEach(function (l, i) { cell(l, x, t.y + 3, w[i], !!(bold[i] || total), BLACK, align[i]); x += w[i]; });
        t.y += h; t.box(L, t.y - 0.3, sum, total ? 1 : 0.5, total ? RED : '0.55 0.57 0.6');
      });
    },
    numbers: function (label, value) {
      var t = this, w = (RIGHT - L) / label.length; t.box(L, t.y, RIGHT - L, 18, RED); t.box(L, t.y + 18, RIGHT - L, 34, WHITE);
      label.forEach(function (s, i) { var v = String(value[i]), x = L + i * w; t.text(x + (w - width(s, 9, true)) / 2, t.y + 5, s, 9, true, WHITE); t.text(x + (w - width(v, 20, true)) / 2, t.y + 26, v, 20, true, BLACK); });
      t.y += 52; t.box(L, t.y, RIGHT - L, 1, RED); t.y += 1;
    },
    done: function (title) {
      var t = this, size, j = t.paper, i; t.pages.forEach(function (p, k) { t.p = p; var n = 'Page ' + (k + 1) + ' of ' + t.pages.length; t.text(L, 696, t.foot, 7, false, GREY); t.text(RIGHT - width(n, 7, false), 696, n, 7, false, GREY); });
      for (i = 2; i + 9 < j.length;) { if (j[i + 1] >= 0xC0 && j[i + 1] <= 0xC2) { size = [j[i + 7] * 256 + j[i + 8], j[i + 5] * 256 + j[i + 6]]; break; } i += 2 + j[i + 2] * 256 + j[i + 3]; }
      if (!size) return Promise.reject(new Error('The letterhead cannot be read.'));
      return Promise.all(t.pages.map(function (p) { var b = utf8('q 612 0 0 792 0 0 cm /P Do Q\n' + p.join('')); return canPress ? press(b, 'deflate') : b; })).then(function (body) {
        var out = [], at = [], pos = 0, put = function (x) { if (typeof x === 'string') x = utf8(x); out.push(x); pos += x.length; }, open = function () { at.push(pos); put(at.length + ' 0 obj\n'); }, stream = function (dict, data) { open(); put('<<' + dict + '/Length ' + data.length + '>>\nstream\n'); put(data); put('\nendstream\nendobj\n'); };
        put('%PDF-1.4\n%LTE\n'); open(); put('<</Type/Catalog/Pages 2 0 R>>\nendobj\n');
        open(); put('<</Type/Pages/Count ' + body.length + '/Kids[' + body.map(function (x, i) { return 7 + i * 2 + ' 0 R'; }).join(' ') + ']>>\nendobj\n');
        ['Helvetica', 'Helvetica-Bold'].forEach(function (f) { open(); put('<</Type/Font/Subtype/Type1/BaseFont/' + f + '/Encoding/WinAnsiEncoding>>\nendobj\n'); });
        stream('/Type/XObject/Subtype/Image/Width ' + size[0] + '/Height ' + size[1] + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode', j);
        open(); put('<</Title(' + title.replace(/[^A-Za-z0-9 ,.\-]/g, '') + ')>>\nendobj\n');
        body.forEach(function (b, i) { open(); put('<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>/XObject<</P 5 0 R>>>>/Contents ' + (8 + i * 2) + ' 0 R>>\nendobj\n'); stream(canPress ? '/Filter/FlateDecode' : '', b); });
        var x0 = pos; put('xref\n0 ' + (at.length + 1) + '\n0000000000 65535 f \n' + at.map(function (a) { return ('0000000000' + a).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<</Size ' + (at.length + 1) + '/Root 1 0 R/Info 6 0 R>>\nstartxref\n' + x0 + '\n%%EOF');
        return join(out);
      });
    }
  };
  function pdfSales(D, se, paper) {
    var list = D.list.filter(function (a) { return a.se === se && a.cls !== 'BLACKLISTED'; }), day = long(D.today), d = new Pdf(paper, se + ', as of ' + day), n = function (f) { return String(list.filter(f).length); }, rule = function (k) { return n(function (a) { return a.rule === k; }); };
    d.line(se, 16, true, BLACK, 20); d.line('Accounts as of ' + day, 9, false, GREY, 18);
    d.table(['All accounts', 'To visit', 'Visit approved', 'Quoted, protected', 'Sold, protected', '3 months passed', 'Key accounts', 'VIP accounts'], [66, 66, 66, 66, 66, 66, 66, 66], 'cccccccc', [[String(list.length), n(function (a) { return VISITS.indexOf(a.rule) >= 0; }), rule('done'), rule('quoted'), rule('sold'), rule('over'), n(function (a) { return a.cls === 'KEY'; }), n(function (a) { return a.cls === 'VIP'; })]], 8, [1, 1, 1, 1, 1, 1, 1, 1], false);
    uniq(D.cats.concat(list.map(function (a) { return a.cat; }))).forEach(function (cat) {
      var l = list.filter(function (a) { return a.cat === cat; }).sort(byCo); if (!l.length) return;
      d.y += 16; if (d.y + 80 > END) d.page(); d.line(cat + ' (' + l.length + ')', 11, true, RED, 15);
      d.table(['No.', 'Company', 'Status', 'Remarks', 'Contact', 'Visit date', 'Quotation', 'Last update'], [22, 112, 52, 114, 70, 50, 58, 50], 'clllllll', l.map(function (a, i) { return [String(i + 1), a.company, STATUS[a.rule], a.remarks, a.contact, long(a.visit), a.quote, long(a.last)]; }), 7, [0, 1, 0, 0, 0, 0, 0, 0], false);
    });
    if (!list.length) d.text(L, d.y + 14, 'No accounts yet.', 10, false, BLACK);
    return d.done(se + ' accounts ' + D.today);
  }
  function pdfSummary(D, paper, full) {
    var list = D.list.filter(function (a) { return a.cls !== 'BLACKLISTED'; }), black = D.list.length - list.length, day = long(D.today), title = full ? 'Complete list of accounts' : 'Summary of all accounts', d = new Pdf(paper, title + ', as of ' + day);
    var c = function (l, f) { return l.filter(f).length; }, key = function (a) { return a.cls === 'KEY'; }, vip = function (a) { return a.cls === 'VIP'; }, rule = function (k) { return function (a) { return a.rule === k; }; }, inCat = function (k) { return function (a) { return a.cat === k; }; };
    d.line(title, 16, true, BLACK, 20); d.line('PCAB, Mining, Quarry, Key and VIP accounts as of ' + day, 9, false, GREY, 18);
    if (full) d.table(['No.', 'Company', 'Category', 'Class', 'Sales name', 'Status', 'Last update'], [26, 190, 58, 46, 92, 66, 50], 'cllllll', list.slice().sort(byCo).map(function (a, i) { return [String(i + 1), a.company, a.cat, a.cls, a.se, STATUS[a.rule], long(a.last)]; }), 7, [0, 1, 0, 0, 0, 0, 0], false);
    else {
      var row = function (name, l) { return [name, l.length].concat(D.cats.map(function (k) { return c(l, inCat(k)); }), c(l, function (a) { return D.cats.indexOf(a.cat) < 0; }), c(l, key), c(l, vip), c(l, function (a) { return VISITS.indexOf(a.rule) >= 0; }), c(l, rule('done')), c(l, rule('quoted')), c(l, rule('sold')), c(l, rule('over'))).map(String); };
      d.numbers(['ALL'].concat(D.cats, 'KEY', 'VIP'), [list.length].concat(D.cats.map(function (k) { return c(list, inCat(k)); }), c(list, key), c(list, vip)));
      d.y += 18; d.line('Accounts of each sales name', 11, true, RED, 15);
      var names = D.team.slice().sort().concat(uniq(list.map(function (a) { return a.se; })).filter(function (x) { return D.team.indexOf(x) < 0; }).sort());
      var rows = names.map(function (x) { var l = list.filter(function (a) { return a.se === x; }); return row(x === '' ? 'NO NAME' : x === 'MANAGEMENT' && l.every(vip) ? 'MANAGEMENT (VIP)' : x, l); }); rows.push(row('TOTAL', list));
      d.table(['Sales name', 'All', 'PCAB AAAA', 'PCAB AAA', 'Mining', 'Quarry', 'Others', 'Key', 'VIP', 'To visit', 'Visit approved', 'Quoted', 'Sold', '3 mos. passed'], [100, 30, 34, 34, 34, 34, 34, 30, 28, 32, 40, 36, 28, 34], 'lccccccccccccc', rows, 7.5, [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], true);
      var v = list.filter(vip), mg = c(v, function (a) { return a.se === 'MANAGEMENT'; }); d.y += 8;
      [v.length ? 'VIP accounts: ' + mg + ' held by Management, ' + (v.length - mg) + ' held by the sales team.' : '', 'Key and VIP accounts are already counted in All. Others are company groups. The last five columns are for accounts with a sales name.', black ? black + ' blacklisted are not included.' : ''].forEach(function (s) { if (s) d.line(s, 7.5, false, GREY, 11); });
    }
    return d.done(title + ' ' + D.today);
  }

  /* ---------- Excel ---------- */
  function X(s) { return String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, '').slice(0, 32000).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function C(i) { return String.fromCharCode(65 + i); } // up to 26 columns
  function xcell(at, v, style) {
    if (typeof v === 'number') return '<c r="' + at + '" s="' + (style === 3 ? 5 : style) + '"><v>' + v + '</v></c>';
    if (!v) return '<c r="' + at + '" s="' + style + '"/>';
    if (style === 3 && isD(v)) return '<c r="' + at + '" s="4"><v>' + Math.round((Date.parse(v + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 86400000) + '</v></c>'; // a real Excel date, so it sorts correctly
    return '<c r="' + at + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + X(v) + '</t></is></c>';
  }
  function height(s, row) { var most = 1; row.forEach(function (v, c) { if (typeof v !== 'string' || v === '' || isD(v)) return; most = Math.max(most, v.split('\n').reduce(function (a, x) { return a + Math.max(1, Math.ceil(x.length * 1.12 / s.width[c])); }, 0)); }); return Math.min(405, most * 14 + 4); }
  function book(sheets) {
    var NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PK = 'http://schemas.openxmlformats.org/package/2006/', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', used = {}, files = [], put = function (n, t) { files.push([n, utf8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + t)]); }, each = function (f) { return sheets.map(f).join(''); };
    sheets.forEach(function (s) { var b = s.name.replace(/[\[\]:*?\/\\']/g, ' ').trim().slice(0, 28).trim() || 'Sheet', q = b; for (var i = 2; used[q.toUpperCase()]; i++) q = b + ' ' + i; used[q.toUpperCase()] = 1; s.name = q; });
    put('[Content_Types].xml', '<Types xmlns="' + PK + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + CT + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + CT + 'styles+xml"/>' + each(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + CT + 'worksheet+xml"/>'; }) + '</Types>');
    put('_rels/.rels', '<Relationships xmlns="' + PK + 'relationships"><Relationship Id="rId1" Type="' + RT + '/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    put('xl/_rels/workbook.xml.rels', '<Relationships xmlns="' + PK + 'relationships">' + each(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + RT + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }) + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + RT + '/styles" Target="styles.xml"/></Relationships>');
    put('xl/workbook.xml', '<workbook xmlns="' + NS + '" xmlns:r="' + RT + '"><sheets>' + each(function (s, i) { return '<sheet name="' + X(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }) + '</sheets><definedNames>' + each(function (s, i) { return '<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">\'' + X(s.name) + "'!$A$4:$" + C(s.head.length - 1) + '$' + (4 + s.rows.length) + '</definedName>'; }) + each(function (s, i) { return '<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">\'' + X(s.name) + "'!$4:$4</definedName>"; }) + '</definedNames></workbook>');
    var side = ['left', 'right', 'top', 'bottom'].map(function (k) { return '<' + k + ' style="thin"><color rgb="FFCFD2D4"/></' + k + '>'; }).join('') + '<diagonal/>', font = function (b, sz, col) { return '<font>' + (b ? '<b/>' : '') + '<sz val="' + sz + '"/>' + (col ? '<color rgb="' + col + '"/>' : '') + '<name val="Calibri"/></font>'; }, xf = function (n, f, l, b, al) { return '<xf numFmtId="' + n + '" fontId="' + f + '" fillId="' + l + '" borderId="' + b + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"' + (al ? ' applyAlignment="1"><alignment ' + al + '/></xf>' : '/>'); };
    put('xl/styles.xml', '<styleSheet xmlns="' + NS + '"><numFmts count="1"><numFmt numFmtId="164" formatCode="mmm\\ d\\,\\ yyyy"/></numFmts><fonts count="4">' + font(0, 10) + font(1, 16, 'FFD9161C') + font(1, 10, 'FFFFFFFF') + font(0, 10, 'FF5A5F66') + '</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9161C"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>' + side + '</border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">'
      + xf(0, 0, 0, 0) + xf(0, 1, 0, 0) + xf(0, 2, 2, 1, 'vertical="center" wrapText="1"') + xf(0, 0, 0, 1, 'vertical="top" wrapText="1"') + xf(164, 0, 0, 1, 'horizontal="left" vertical="top"') + xf(0, 0, 0, 1, 'horizontal="center" vertical="top"') + xf(0, 3, 0, 0) + '</cellXfs></styleSheet>');
    sheets.forEach(function (s, i) {
      put('xl/worksheets/sheet' + (i + 1) + '.xml', '<worksheet xmlns="' + NS + '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"' + (i ? '' : ' tabSelected="1"') + '><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A5" sqref="A5"/></sheetView></sheetViews><cols>' + s.width.map(function (w, c) { return '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('')
        + '</cols><sheetData><row r="1" ht="24" customHeight="1">' + xcell('A1', s.title, 1) + '</row><row r="2">' + xcell('A2', s.sub, 6) + '</row><row r="4" ht="26" customHeight="1">' + s.head.map(function (h, c) { return xcell(C(c) + '4', h, 2); }).join('') + '</row>' + s.rows.map(function (r, k) { return '<row r="' + (k + 5) + '" ht="' + height(s, r) + '" customHeight="1">' + r.map(function (v, c) { return xcell(C(c) + (k + 5), v, 3); }).join('') + '</row>'; }).join('')
        + '</sheetData><autoFilter ref="A4:' + C(s.head.length - 1) + (4 + s.rows.length) + '"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>');
    });
    return zip(files);
  }
  function accountSheet(D, name, title, list) {
    var pos = function (l, x, no) { var i = l.indexOf(x); return i < 0 ? no : i; };
    var rows = list.slice().sort(function (a, b) { return pos(D.team, a.se, 999) - pos(D.team, b.se, 999) || cmp(a.se, b.se) || pos(D.cats, a.cat, 9) - pos(D.cats, b.cat, 9) || byCo(a, b); }).map(function (a, i) { return [i + 1, a.se, a.cat, a.company, a.cls === 'BLACKLISTED' ? 'Blacklisted' : STATUS[a.rule], a.remarks, a.contact, a.address, a.visit, a.quote, a.qdate, a.last, a.assigned, a.proof, a.sold, a.cls]; });
    return { name: name, title: title, sub: rows.length + ' accounts, as of ' + long(D.today), head: ['NO.', 'SALES NAME', 'CATEGORY', 'COMPANY', 'STATUS', 'REMARKS', 'CONTACT', 'ADDRESS', 'VISIT DATE', 'QUOTATION', 'QUOTATION DATE', 'LAST UPDATE', 'ASSIGNED', 'VISIT APPROVED', 'SOLD DATE', 'CLASS'], width: [6, 21, 13, 36, 20, 46, 32, 40, 14, 28, 14, 14, 14, 14, 14, 13], rows: rows };
  }

  /* ---------- What the buttons ask for ---------- */
  function week(r) {
    var sub = long(r.from) + ' to ' + long(r.to);
    return book([{ name: 'Summary', title: 'LTE weekly report', sub: sub, head: ['SALES NAME', 'ACCOUNTS UPDATED', 'VISITS', 'QUOTATIONS', 'NEW ACCOUNTS', 'SOLD', 'TOTAL ACCOUNTS'], width: [30, 14, 12, 14, 16, 12, 17], rows: r.team.map(function (x) { return [x.se, x.n, x.visits, x.quotes, x.added, x.sold, x.total]; }) },
      { name: 'Updates', title: 'What was updated', sub: sub, head: ['SALES NAME', 'DATE', 'CATEGORY', 'COMPANY', 'UPDATED', 'REMARKS'], width: [24, 14, 14, 42, 28, 70], rows: r.rows.map(function (x) { return [x.se, x.date, x.cat, x.company, x.what, x.remarks]; }) }]).then(function (b) { return { name: 'LTE weekly report ' + r.from + ' to ' + r.to + '.xlsx', data: b }; });
  }
  function make(what, arg, D) { // D comes from the server, only for Mira
    var day = D.today, paper = D.paper ? Uint8Array.from(atob(D.paper), function (c) { return c.charCodeAt(0); }) : null, file = function (n) { return function (b) { return { name: fileName(n), data: b }; }; };
    if (what === 'pdfsum') return pdfSummary(D, paper, false).then(file('LTE summary of all accounts ' + day + '.pdf'));
    if (what === 'pdflist') return pdfSummary(D, paper, true).then(file('LTE complete list of accounts ' + day + '.pdf'));
    if (what === 'pdf') return pdfSales(D, arg, paper).then(file('LTE accounts ' + arg + ' ' + day + '.pdf'));
    if (what === 'pdfzip') {
      var jobs = [['00 SUMMARY OF ALL ACCOUNTS ', pdfSummary(D, paper, false)], ['00 COMPLETE LIST OF ACCOUNTS ', pdfSummary(D, paper, true)]].concat(D.team.slice().sort().map(function (n, i) { return [('0' + (i + 1)).slice(-2) + ' ' + n + ' ', pdfSales(D, n, paper)]; }));
      return Promise.all(jobs.map(function (j) { return j[1]; })).then(function (l) { return zip(l.map(function (b, i) { return [fileName(jobs[i][0] + day + '.pdf'), b]; })); }).then(file('LTE accounts PDF ' + day + '.zip'));
    }
    var of = function (n) { return D.list.filter(function (a) { return a.se === n; }); };
    if (what === 'se') return book([accountSheet(D, arg, arg, of(arg))]).then(file('LTE accounts ' + arg + ' ' + day + '.xlsx'));
    return book([accountSheet(D, 'ALL ACCOUNTS', 'LTE ACCOUNTS', D.list)].concat(uniq(D.team.concat(D.list.map(function (a) { return a.se; }))).filter(function (n) { return n && of(n).length; }).map(function (n) { return accountSheet(D, n, n, of(n)); }))).then(file('LTE accounts ' + day + '.xlsx'));
  }

  /* ---------- Stamp on the visit photo: LTE logo, company, contact, visit date, time ---------- */
  function stamp(photo, lines, done, bad) {
    var i = new Image(), logo = new Image(), left = 2, go = function () {
      if (--left) return; var w = i.width, f = Math.max(13, w / 40), line = Math.floor(f * 1.45), pad = Math.floor(f * 0.7), strip = line * 4 + pad * 2, c = document.createElement('canvas'), g = c.getContext('2d'), size = strip - pad * 2, room = w - size - pad * 3;
      c.width = w; c.height = i.height + strip; g.fillStyle = '#fff'; g.fillRect(0, 0, w, c.height); g.drawImage(i, 0, 0); g.fillStyle = '#d9161c'; g.fillRect(0, i.height, w, Math.max(3, w / 300)); g.drawImage(logo, pad, i.height + pad + 2, size, size);
      g.fillStyle = '#000'; g.textBaseline = 'top'; lines.forEach(function (s, k) { g.font = (k ? f * 0.88 : 'bold ' + f) + 'px Arial, sans-serif'; if (g.measureText(s).width > room) { while (s && g.measureText(s + '...').width > room) s = s.slice(0, -1); s += '...'; } g.fillText(s, pad * 2 + size, i.height + pad + 4 + line * k); });
      done(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
    };
    i.onload = logo.onload = go; i.onerror = logo.onerror = function () { bad('This photo cannot be used. Try another one.'); }; i.src = 'data:image/jpeg;base64,' + photo; logo.src = 'icon.png';
  }
  return { make: make, week: week, stamp: stamp };
})();
