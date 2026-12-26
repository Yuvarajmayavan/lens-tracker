/* Lens tracking: the office data.
   This script belongs to one private Google Sheet. It answers the app on the staff phones and writes every order into the Sheet.
   There are no names and no keys in this file: they are in the Sheet and in its script settings. */
var APP = 'https://yuvarajmayavan.github.io/lens-tracker/', VERSION = 1, DAY = 864e5, KEEP = 120;   // finished orders stay on the phones for this many days

/* The tabs of the Sheet. People may change Customers, Staff, Items and Boxes by hand. The app writes the others. */
var TABS = {
  Orders: ['Order', 'Ordered on', 'Type', 'Salesperson', 'Hospital', 'City', 'Items', 'Price', 'SRH', 'Status', 'Waiting for', 'Invoice or challan', 'Packs', 'Delivers', 'Sent by', 'POD or bus', 'Dispatched', 'Delivered', 'Finish by', 'Closed', 'Last change'],
  History: ['Time', 'Order', 'Hospital', 'Step', 'Person', 'Note', 'Photo'],
  Customers: ['SAP code', 'Name', 'City', 'Salesperson'],
  Staff: ['Name', 'Work'],
  Items: ['Model no', 'Name', 'Type', 'Toric'],
  Boxes: ['Product number', 'Model no', 'Power', 'Cylinder', 'Size', 'Axis', 'Added by', 'Time', 'Asked'],
  Data: ['uid', 'id', 'rev', 'ver', 'last', 'done', 'serials', 'bills', 'json'],
  Photos: ['id', 'file', 'order', 'what', 'by', 'time']
};
var LISTS = ['Customers', 'Staff', 'Items', 'Boxes'], DATES = { Orders: [2, 17, 18, 19, 20, 21], History: [1], Boxes: [8], Photos: [6] };
var WORK = { sales: 'Sales', office: 'Office', delivery: 'Delivery' };
/* What each person may add to the history of an order */
var MAY = {
  sales: ' ordered cancelled delivered used notused later sentback ',
  office: ' confirmed unconfirmed hold rejected cancelled invoiced assigned informed used notused later sentback usedbill back ',
  delivery: ' wrong packed dispatched delivered collected '
};
var STEP = {
  ordered: 'Ordered', confirmed: 'Confirmed', unconfirmed: 'Confirm undone', hold: 'On hold', rejected: 'Rejected', cancelled: 'Cancelled', invoiced: 'Invoice or challan made', assigned: 'Delivery person changed',
  wrong: 'Wrong box stopped', packed: 'Packed and handed over', dispatched: 'Dispatched', delivered: 'Delivered', informed: 'Salesperson informed', used: 'Used', notused: 'Not used', later: 'Not ready yet',
  sentback: 'Sent back by hospital', collected: 'Collected from hospital', usedbill: 'Used lens billed', back: 'Back in office', closed: 'Closed'
};

/* ---------- Requests from the phones ---------- */
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet() { return out_({ ok: true, app: 'lens-tracking', v: VERSION }); }
function doPost(e) {
  var q; try { q = JSON.parse(e.postData.contents); } catch (x) { return out_({ error: 'bad' }); }
  try { return out_(answer_(q || {})); }
  catch (x) { console.error(x && x.stack || x); return out_({ error: 'server', text: String(x && x.message || x).slice(0, 200) }); }
}
function answer_(q) {
  var props = PropertiesService.getScriptProperties(), all = props.getProperties();
  if (!all.KEY) { setup(); all = props.getProperties(); }
  if (q.a === 'hello' || q.a === 'login') {
    if (typeof q.k !== 'string' || q.k !== all.KEY) return { error: 'key' };
    return q.a === 'hello' ? hello_(all) : login_(q, all, props);
  }
  var me = all['T:' + hash_(String(q.t || ''))]; if (!me) return { error: 'login' }; me = JSON.parse(me);
  if (q.a === 'sync') return sync_(q, me, all, props);
  if (q.a === 'photo') return photo_(q);
  if (q.a === 'photoadd') return photoAdd_(q, me, all, props);
  if (q.a === 'old') return { docs: old_(q, me) };
  if (q.a === 'pin') return pin_(q, me, all, props);
  if (q.a === 'resetpin') return resetPin_(q, me, props);
  if (q.a === 'link') return me.r === 'office' || me.r === 'sales' ? { link: link_(all) } : { error: 'may' };
  if (q.a === 'bye') { props.deleteProperty('T:' + hash_(q.t)); return { ok: true }; }
  return { error: 'bad' };
}

/* ---------- Login: the office key opens the list of names, the PIN proves the person ---------- */
function hash_(s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)); }
function pinHash_(salt, pin) { var h = salt + '|' + pin; for (var i = 0; i < 60; i++) h = hash_(h + salt); return h; }
function random_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }
function hello_(all) { return { staff: staff_().map(function (p) { return [p.name, p.work, all['P:' + p.name] ? 1 : 0]; }) }; }
function login_(q, all, props) {
  var p = staff_().filter(function (x) { return x.name === q.name; })[0]; if (!p) return { error: 'name' };
  var wrong = JSON.parse(all['W:' + p.name] || '{"n":0,"until":0}'), now = Date.now(), saved = all['P:' + p.name];
  if (wrong.until > now) return { error: 'wait', s: Math.ceil((wrong.until - now) / 1000) };
  if (!/^\d{4}$/.test(q.pin || '')) return { error: 'pin' };
  if (!saved) {
    if (!q.first) return { error: 'first' };
    var salt = random_(); props.setProperty('P:' + p.name, salt + '$' + pinHash_(salt, q.pin));
  } else {
    var cut = saved.split('$');
    if (pinHash_(cut[0], q.pin) !== cut[1]) {
      wrong.n++; if (wrong.n >= 5) wrong = { n: 0, until: now + 6e5 };
      props.setProperty('W:' + p.name, JSON.stringify(wrong)); return wrong.until ? { error: 'wait', s: 600 } : { error: 'pin', left: 5 - wrong.n };
    }
  }
  if (all['W:' + p.name]) props.deleteProperty('W:' + p.name);
  var t = random_(); props.setProperty('T:' + hash_(t), JSON.stringify({ n: p.name, r: p.work, t: now }));
  return { t: t, me: { name: p.name, role: p.work } };
}
function pin_(q, me, all, props) {
  var cut = String(all['P:' + me.n] || '').split('$'); if (!/^\d{4}$/.test(q.pin || '')) return { error: 'pin' };
  if (cut[1] && pinHash_(cut[0], q.old || '') !== cut[1]) return { error: 'old' };
  var salt = random_(); props.setProperty('P:' + me.n, salt + '$' + pinHash_(salt, q.pin)); return { ok: true };
}
/* The office can clear a forgotten PIN. All phones of that person must then log in again. */
function resetPin_(q, me, props) { if (me.r !== 'office') return { error: 'may' }; forget_(String(q.name || ''), props); return { ok: true }; }
function forget_(name, props) {
  var all = props.getProperties(); props.deleteProperty('P:' + name); props.deleteProperty('W:' + name);
  Object.keys(all).forEach(function (k) { if (k.indexOf('T:') === 0 && JSON.parse(all[k]).n === name) props.deleteProperty(k); });
}

/* ---------- The Sheet ---------- */
function tab_(name) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name); }
function rows_(name, cols) { var s = tab_(name), n = s.getLastRow() - 1; return n > 0 ? s.getRange(2, 1, n, cols || TABS[name].length).getValues() : []; }
/* Text that starts like a formula must stay text */
function text_(v) { v = v == null ? '' : String(v); return /^[=+\-@']/.test(v) ? "'" + v : v; }
function clean_(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
function staff_() {
  var seen = {};
  return rows_('Staff').map(function (r) { var w = clean_(r[1]).toLowerCase(); return { name: clean_(r[0]).slice(0, 30), work: /^s/.test(w) ? 'sales' : /^o/.test(w) ? 'office' : /^d/.test(w) ? 'delivery' : '' }; })
    .filter(function (p) { if (!p.name || !p.work || seen[p.name]) return false; seen[p.name] = 1; return true; });
}
function lists_() {
  var staff = { sales: [], office: [], delivery: [] }; staff_().forEach(function (p) { staff[p.work].push(p.name); });
  return {
    staff: staff,
    cust: rows_('Customers').map(function (r) { return r.map(clean_); }).filter(function (r) { return r[1]; }),
    items: rows_('Items').map(function (r) { return r.map(clean_); }).filter(function (r) { return r[0] && r[1]; }),
    boxes: rows_('Boxes').map(function (r) { return [clean_(r[0]), clean_(r[1]), num_(r[2]), num_(r[3]), clean_(r[4]), clean_(r[5]), clean_(r[6]), r[7] ? +new Date(r[7]) : 0, r[8] ? 1 : 0]; }).filter(function (r) { return r[0] && r[1]; })
  };
}
function num_(v) { v = String(v == null ? '' : v).replace(/^'/, '').replace(',', '.').replace(/\s*d$/i, '').trim(); return v === '' || isNaN(+v) ? null : +v; }

/* ---------- Orders: a phone sends its changes and gets the changes of the others ---------- */
function sync_(q, me, all, props) {
  var r = { now: Date.now(), e: +all.EPOCH || 1 }, fresh = q.e === r.e, v = fresh ? +q.v || 0 : 0;
  var push = fresh ? (q.push || []).slice(0, 20) : [], boxes = q.boxes || [], cust = q.cust || [], lock = null, mine = {};
  if (push.length || boxes.length || cust.length) {
    lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return { error: 'busy' };
  }
  try {
    if (lock) {
      all = props.getProperties(); var c = { ver: +all.VER || 0, seq: +all.SEQ || 0, data: rows_('Data', 8), json: tab_('Data'), hist: [] };
      if (push.length) {
        r.push = push.map(function (p) { var x; try { x = put_(p, me, c); } catch (z) { console.error(z && z.stack || z); x = { no: 'The Sheet could not save this step: ' + String(z && z.message || z).slice(0, 120) }; } x.uid = p.uid; if (x.rev) mine[p.uid] = x.rev; return x; });
        if (c.hist.length) { var h = tab_('History'); h.getRange(h.getLastRow() + 1, 1, c.hist.length, 7).setValues(c.hist); }
        props.setProperties({ VER: String(c.ver), SEQ: String(c.seq) }); all.VER = c.ver;
      }
      if (boxes.length || cust.length) { addLists_(boxes, cust, me); all.LV = (+all.LV || 1) + 1; props.setProperty('LV', String(all.LV)); }
      SpreadsheetApp.flush();
    }
  } finally { if (lock) lock.releaseLock(); }
  r.v = +all.VER || 0; r.lv = +all.LV || 1;
  if (q.lv !== r.lv || !fresh) {
    r.lists = lists_();                                   // a name that is no longer in the Staff tab is logged out here
    if (r.lists.staff[me.r].indexOf(me.n) < 0) { props.deleteProperty('T:' + hash_(q.t)); return { error: 'login' }; }
  }
  if (v !== r.v || !fresh) r.docs = changed_(v, me, mine);
  return r;
}
function changed_(v, me, mine) {
  var old = Date.now() - KEEP * DAY, hit = [];
  rows_('Data', 8).forEach(function (r, i) { if (r[3] > v && mine[r[0]] !== r[2] && (v || !r[5] || r[4] > old)) hit.push(i + 2); });
  return docs_(hit, me);
}
/* Reads single cells while there are only a few, and the whole column when there are many */
function docs_(at, me) {
  if (!at.length) return []; var s = tab_('Data'), json;
  if (at.length > 6) { var a = at[0], z = at[at.length - 1], all = s.getRange(a, 9, z - a + 1, 1).getValues(); json = at.map(function (n) { return all[n - a][0]; }); }
  else json = at.map(function (n) { return s.getRange(n, 9).getValue(); });
  return json.map(function (j) { return show_(JSON.parse(j), me); });
}
/* Delivery people do not get prices */
function show_(o, me) { if (me.r === 'delivery') o.lenses.forEach(function (l) { delete l.price; }); return o; }
function old_(q, me) {
  var t = clean_(q.q).toLowerCase(), hit = []; if (t.length < 3) return []; var s = tab_('Data'), n = s.getLastRow() - 1; if (n < 1) return [];
  var j = s.getRange(2, 9, n, 1).getValues();
  for (var i = n - 1; i >= 0 && hit.length < 30; i--) if (String(j[i][0]).toLowerCase().indexOf(t) >= 0) hit.push(show_(JSON.parse(j[i][0]), me));
  return hit;
}

/* Saves one order. base is the version the phone had. If another person was faster, the phone gets the newer order and repeats its step on that. */
function put_(p, me, c) {
  var doc = p.doc, at = -1, i, cur = null; if (!doc || typeof doc.uid !== 'string' || doc.uid !== p.uid || !Array.isArray(doc.events) || !Array.isArray(doc.lenses)) return { no: 'This order is not complete.' };
  for (i = 0; i < c.data.length; i++) if (c.data[i][0] === p.uid) { at = i; break; }
  if (at >= 0) { cur = JSON.parse(c.json.getRange(at + 2, 9).getValue()); if (cur.rev !== p.base) return { clash: 1, doc: show_(cur, me) }; }
  var no = wrong_(cur, doc, me) || twice_(doc, c, at); if (no) return { no: no, doc: cur && show_(cur, me) };
  if (cur) { doc.id = cur.id; doc.rev = cur.rev + 1; if (me.r === 'delivery') doc.lenses.forEach(function (l, k) { if (cur.lenses[k] && cur.lenses[k].price != null) l.price = cur.lenses[k].price; }); }
  else { doc.id = 'LT-' + ('000' + (++c.seq)).slice(-Math.max(4, String(c.seq).length)); doc.rev = 1; }
  var json = JSON.stringify(doc); if (json.length > 49000) return { no: 'This order is too big for the Sheet. Make two orders.', doc: cur && show_(cur, me) };
  var last = doc.events[doc.events.length - 1].t, done = /^(closed|rejected|cancelled)$/.test(doc.status) ? 1 : 0;
  var line = [doc.uid, doc.id, doc.rev, ++c.ver, last, done, ' ' + live_(doc).join(' ') + ' ', '|' + bills_(doc).join('|').toLowerCase() + '|#' + doc.hospital.toLowerCase()], n = at < 0 ? c.data.length + 2 : at + 2;
  c.json.getRange(n, 1, 1, 9).setValues([[line[0], line[1], line[2], line[3], line[4], line[5], text_(line[6]), text_(line[7]), json]]);
  tab_('Orders').getRange(orderLine_(doc.id, n), 1, 1, 21).setValues([row_(doc, p.row || {})]);
  doc.events.slice(cur ? cur.events.length : 0).forEach(function (e) { c.hist.push([new Date(e.t), doc.id, text_(doc.hospital), STEP[e.k] || e.k, text_(e.who || 'App'), text_(e.note), text_(e.photo && e.photo !== 'sample' ? 'Photo is coming ' + e.photo : '')]); });
  if (at < 0) c.data.push(line); else c.data[at] = line;
  return { rev: doc.rev, id: doc.id };
}
/* Somebody may have sorted the Orders tab, so the line is found by its order number */
function orderLine_(id, guess) {
  var s = tab_('Orders'), ids = s.getRange(1, 1, Math.max(1, s.getLastRow()), 1).getValues(), i; if (ids[guess - 1] && ids[guess - 1][0] === id) return guess;
  for (i = 1; i < ids.length; i++) if (ids[i][0] === id) return i + 1;
  return ids.length + 1;
}
/* The history can only grow. A new line needs the name and the work of the person who is logged in. */
function wrong_(cur, doc, me) {
  var was = cur ? cur.events : [], i, e, NO = 'You are not allowed to do this step.';
  if (doc.events.length < was.length || !doc.events.length || doc.events.length > was.length + 60 || doc.lenses.length > 60) return 'This order is not complete.';
  for (i = 0; i < was.length; i++) if (JSON.stringify(was[i]) !== JSON.stringify(doc.events[i])) return 'The history of an order cannot be changed.';
  for (; i < doc.events.length; i++) {
    e = doc.events[i]; if (e.k === 'closed') { if (e.who) return NO; continue; }
    if (e.who !== me.n || e.role !== me.r || MAY[me.r].indexOf(' ' + e.k + ' ') < 0) return NO;
    if (typeof e.t !== 'number' || e.t > Date.now() + 3e5) e.t = Date.now();
  }
  if (!cur) return me.r === 'sales' && doc.owner === me.n && doc.events[0].k === 'ordered' ? '' : NO;
  return doc.owner !== cur.owner || doc.type !== cur.type || doc.hospital !== cur.hospital || doc.lenses.length !== cur.lenses.length ? 'This order is not complete.' : '';
}
/* Serial numbers of boxes that are out, and all bill numbers. None of them may be in two orders. */
function live_(o) { return o.lenses.filter(function (l) { return l.sn && !(l.state === 'closed' && (l.how === 'returned' || l.how === 'not sent')); }).map(function (l) { return l.sn; }); }
function bills_(o) { var b = o.doc && o.doc.no ? [o.doc.no] : []; o.lenses.forEach(function (l) { if (l.inv && b.indexOf(l.inv) < 0) b.push(l.inv); }); return b; }
function twice_(doc, c, at) {
  var sn = live_(doc), bill = bills_(doc).map(function (x) { return x.toLowerCase(); }), i, k;
  for (i = 0; i < c.data.length; i++) {
    if (i === at) continue; var r = c.data[i], s = String(r[6]), b = String(r[7]);
    for (k = 0; k < sn.length; k++) if (s.indexOf(' ' + sn[k] + ' ') >= 0) return 'Serial ' + sn[k] + ' is already in ' + r[1] + '.';
    if (b.slice(b.indexOf('|#') + 2) === doc.hospital.toLowerCase()) continue;       // one invoice may cover two orders of the same hospital
    for (k = 0; k < bill.length; k++) if (b.indexOf('|' + bill[k] + '|') >= 0) return 'Number ' + bill[k].toUpperCase() + ' is already used in ' + r[1] + '.';
  }
  return '';
}
/* One line that people can read. The phone sends the words, the times come from the history. */
function row_(o, w) {
  var time = function (k) { for (var i = o.events.length - 1; i >= 0; i--) if (o.events[i].k === k) return new Date(o.events[i].t); return ''; }, sent = time('dispatched');
  var own = o.lenses.filter(function (l) { return l.price != null; }).map(function (l) { return l.price; }).filter(function (p, i, a) { return a.indexOf(p) === i; });
  return [o.id, time('ordered'), text_(w.type), text_(o.owner), text_(o.cust && o.cust.name || o.hospital), text_(o.cust && o.cust.city), text_(w.items), o.type === 'sample' ? 'Sample' : own.length ? 'Custom: ' + own.join(', ') : 'Default', text_(o.srh), text_(w.status), text_(w.wait),
    text_(bills_(o).join(', ')), text_(o.pack), text_(o.deliv), text_(w.sent), text_(w.ref), sent, time('delivered'), sent && o.type === 'consignment' ? new Date(+sent + 15 * DAY) : '', o.status === 'closed' ? time('closed') : '', new Date(o.events[o.events.length - 1].t)];
}
function addLists_(boxes, cust, me) {
  if (boxes.length) {
    var s = tab_('Boxes'), have = {}; rows_('Boxes').forEach(function (r, i) { have[clean_(r[0])] = i + 2; }); var more = [];
    boxes.slice(0, 3000).forEach(function (b) {
      var no = String(b[0] || ''); if (!/^\d{14}$/.test(no)) return; var drop = !b[1];
      var line = drop ? ['', '', '', '', '', '', '', '', ''] : ["'" + no, text_(b[1]), b[2] == null ? '' : b[2], b[3] == null ? '' : b[3], text_(b[4]), text_(b[5]), text_(me.n), new Date(), b[8] ? 'yes' : ''];
      if (have[no]) s.getRange(have[no], 1, 1, 9).setValues([line]); else if (!drop) { more.push(line); }
    });
    if (more.length) s.getRange(s.getLastRow() + 1, 1, more.length, 9).setValues(more);
  }
  if (cust.length && me.r === 'office') {
    var t = tab_('Customers'), known = {}; rows_('Customers').forEach(function (r) { known[(clean_(r[1]) + '|' + clean_(r[2])).toLowerCase()] = 1; });
    var add = cust.slice(0, 50).map(function (x) { return [text_(clean_(x[0])), text_(clean_(x[1]).slice(0, 80)), text_(clean_(x[2]).slice(0, 40)), text_(clean_(x[3]))]; }).filter(function (x) { return x[1] && !known[(clean_(x[1]) + '|' + clean_(x[2])).toLowerCase()]; });
    if (add.length) t.getRange(t.getLastRow() + 1, 1, add.length, 4).setValues(add);
  }
}

/* ---------- Photos: saved in one Drive folder of the owner. The script can open only the files it made itself. ---------- */
function photoAdd_(q, me, all, props) {
  if (!/^p:[\w-]{8,40}$/.test(q.id || '') || typeof q.data !== 'string' || q.data.length > 6e6) return { error: 'bad' };
  if (file_(q.id)) return { ok: true };                 // it came already, only the answer was lost
  var folder = all.FOLDER; if (!folder) { folder = Drive.Files.create({ name: 'Lens tracking photos', mimeType: 'application/vnd.google-apps.folder' }, null, { fields: 'id' }).id; props.setProperty('FOLDER', folder); }
  var name = clean_(q.name).replace(/[^\w .-]/g, '').slice(0, 80) || 'Photo';
  var f = Drive.Files.create({ name: name + '.jpg', parents: [folder] }, Utilities.newBlob(Utilities.base64Decode(q.data), 'image/jpeg', name + '.jpg'), { fields: 'id' }).id;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var s = tab_('Photos'); s.getRange(s.getLastRow() + 1, 1, 1, 6).setValues([[q.id, f, text_(q.order), text_(name), text_(me.n), new Date()]]);
    var cell = tab_('History').createTextFinder('Photo is coming ' + q.id).findNext(); if (cell) cell.setNumberFormat('General').setFormula('=HYPERLINK("https://drive.google.com/file/d/' + f + '/view","Open photo")');
  } finally { lock.releaseLock(); }
  CacheService.getScriptCache().put('F:' + q.id, f, 21600); return { ok: true };
}
function file_(id) {
  var c = CacheService.getScriptCache(), f = c.get('F:' + id), r; if (f) return f;
  r = rows_('Photos', 2).filter(function (x) { return x[0] === id; })[0]; if (r) c.put('F:' + id, r[1], 21600); return r ? r[1] : '';
}
function photo_(q) {
  var f = file_(String(q.id || '')); if (!f) return { error: 'none' };
  var x = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + f + '?alt=media', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  return x.getResponseCode() === 200 ? { data: Utilities.base64Encode(x.getBlob().getBytes()) } : { error: 'none' };
}

/* ---------- First start, the staff link and the menu in the Sheet ---------- */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), props = PropertiesService.getScriptProperties(), first = ss.getSheets()[0];
  if (!ss.getSheetByName('Start')) first.setName('Start');
  Object.keys(TABS).forEach(function (n) {
    if (ss.getSheetByName(n)) return; var s = ss.insertSheet(n, ss.getSheets().length), h = TABS[n];
    s.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#1238d6').setFontColor('#ffffff'); s.setFrozenRows(1);
    s.getRange(2, 1, s.getMaxRows() - 1, h.length).setNumberFormat('@').setVerticalAlignment('top');
    (DATES[n] || []).forEach(function (k) { s.getRange(2, k, s.getMaxRows() - 1, 1).setNumberFormat(n === 'Orders' && k === 19 ? 'dd mmm yyyy' : 'dd mmm yyyy, h:mm am/pm'); });
    if (n === 'Data') s.getRange(2, 3, s.getMaxRows() - 1, 4).setNumberFormat('0');
    if (n === 'Data' || n === 'Photos') s.hideSheet();
    if (n === 'Orders' || n === 'History') s.protect().setDescription('Written by the app').setWarningOnly(true);
  });
  if (!props.getProperty('KEY')) props.setProperties({ KEY: random_().slice(0, 32), VER: '0', SEQ: '100', LV: '1', EPOCH: String(Date.now()) });
  start_();
}
function link_(all) {
  var url = all.URL; if (!url) { url = ScriptApp.getService().getUrl() || ''; if (/\/exec$/.test(url)) PropertiesService.getScriptProperties().setProperty('URL', url); }
  var id = (/\/s\/([\w-]+)\/exec/.exec(url) || [])[1]; return id ? APP + '#join=' + id + '.' + all.KEY : '';
}
function start_() {
  var s = tab_('Start'), all = PropertiesService.getScriptProperties().getProperties(); if (!s) return;
  s.getRange(1, 1, 9, 1).setValues([['Lens tracking'], ['Send this link to your staff on WhatsApp. Each person opens it once on his own phone.'], [link_(all) || 'The link comes here after the first start.'], ['Keep the link inside the office. To stop an old link, use the menu "Lens app" on a computer.'], [''],
    ['Staff: write a name and Sales, Office or Delivery. The app shows it at once.'], ['Customers: paste SAP code, name, city and salesperson from Excel.'], ['Orders and History are written by the app. Do not change them by hand.'], ['Do not write patient names anywhere.']]);
  s.getRange('A1').setFontSize(18).setFontWeight('bold'); s.getRange('A3').setFontWeight('bold'); s.setColumnWidth(1, 900); s.getRange(1, 1, 9, 1).setWrap(true);
}
function onOpen() { SpreadsheetApp.getUi().createMenu('Lens app').addItem('Show the staff link', 'showLink').addItem('Make a new staff link', 'newLink').addItem('Reset a PIN', 'askPin').addSeparator().addItem('Remove all orders and start new', 'cleanOrders').addToUi(); }
function onEdit(e) { var n = e && e.range && e.range.getSheet().getName(); if (LISTS.indexOf(n) >= 0) { var p = PropertiesService.getScriptProperties(); p.setProperty('LV', String((+p.getProperty('LV') || 1) + 1)); } }
function showLink() { start_(); SpreadsheetApp.getUi().alert('Staff link', link_(PropertiesService.getScriptProperties().getProperties()), SpreadsheetApp.getUi().ButtonSet.OK); }
function newLink() {
  var ui = SpreadsheetApp.getUi(); if (ui.alert('Make a new staff link?', 'The old link stops for new phones. People who are logged in stay logged in.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  PropertiesService.getScriptProperties().setProperty('KEY', random_().slice(0, 32)); showLink();
}
function askPin() {
  var ui = SpreadsheetApp.getUi(), a = ui.prompt('Reset a PIN', 'Write the name exactly as in the Staff tab. The person then chooses a new PIN.', ui.ButtonSet.OK_CANCEL), n = clean_(a.getResponseText());
  if (a.getSelectedButton() !== ui.Button.OK || !n) return; forget_(n, PropertiesService.getScriptProperties()); ui.alert(n + ' can choose a new PIN now.');
}
function cleanOrders() {
  var ui = SpreadsheetApp.getUi(); if (ui.alert('Remove all orders?', 'All orders and their history will be deleted, also on the phones. Staff and customers stay. This cannot be undone.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  ['Orders', 'History', 'Data', 'Photos'].forEach(function (n) { var s = tab_(n), k = s.getLastRow() - 1; if (k > 0) s.getRange(2, 1, k, TABS[n].length).clearContent(); });
  PropertiesService.getScriptProperties().setProperties({ VER: '0', SEQ: '100', EPOCH: String(Date.now()) }); ui.alert('All orders are removed.');
}
