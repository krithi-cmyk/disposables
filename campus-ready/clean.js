/* Campus Ready text rules. Pure functions, no page imports, so they run in Node tests too.
   The database applies the same rules again (update-2.sql), so the browser is never trusted alone. */
(function (root) {
  var CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;          // control chars (keeps \t \n \r for now)
  var INVISIBLE = /[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF]/g; // zero-width, bidi, soft hyphen
  var TAG = /<[^<>]*>/g;

  function cutCodePoints(s, max) {            // never splits an emoji or other surrogate pair
    var cps = Array.from(s);
    return cps.length > max ? cps.slice(0, max).join('') : s;
  }
  function codePointLength(s) { return Array.from(s || '').length; }

  // multiline: keep single line breaks (question box); otherwise everything becomes one line.
  function cleanText(v, max, multiline) {
    var s = String(v == null ? '' : v).normalize('NFC').replace(CTRL, '').replace(INVISIBLE, '');
    var prev;
    do { prev = s; s = s.replace(TAG, ''); } while (s !== prev);   // strip tags until stable
    s = s.replace(/[<>]/g, '');                                     // leftovers of broken tags
    if (multiline) {
      s = s.replace(/\r\n?/g, '\n').replace(/[\t\f\v \u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]+/g, ' ')
           .replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n');
    } else {
      s = s.replace(/\s+/g, ' ');
    }
    s = s.trim();
    if (max) s = cutCodePoints(s, max).trim();
    return s;
  }
  function cleanMobile(v) {
    var s = String(v == null ? '' : v).replace(/[^\d+]/g, '');
    return s.charAt(0) + s.slice(1).replace(/\+/g, '');           // only a leading +
  }
  function validMobile(m) { return /^\+?\d{10,15}$/.test(m); }
  function cleanEmail(v) { return cleanText(v, 200).replace(/\s/g, '').toLowerCase(); }
  function validEmail(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && codePointLength(e) <= 200; }
  function cleanSource(v) { return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || null; }
  // Back-off for retries: full jitter, capped.
  function backoff(attempt, base, cap) { base = base || 600; cap = cap || 5000; return Math.round(Math.random() * Math.min(cap, base * Math.pow(2, attempt))); }

  var api = { cleanText: cleanText, cleanMobile: cleanMobile, validMobile: validMobile, cleanEmail: cleanEmail,
              validEmail: validEmail, cleanSource: cleanSource, codePointLength: codePointLength, cutCodePoints: cutCodePoints, backoff: backoff };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CRClean = api;
})(this);
