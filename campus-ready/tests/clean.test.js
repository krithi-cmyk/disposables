// Run: node campus-ready/tests/clean.test.js
const assert = require('assert'); const C = require('../clean.js'); let n = 0;
const t = (name, fn) => { fn(); n++; };
t('strips tags until stable', () => assert.strictEqual(C.cleanText('Ram<scr<script>ipt>alert(1)</script>', 120), 'Ramalert(1)'));
t('strips zero-width and bidi', () => assert.strictEqual(C.cleanText('A\u200Bb\u202Ec\uFEFF', 20), 'Abc'));
t('strips control chars', () => assert.strictEqual(C.cleanText('a\u0007b\u0000c', 20), 'abc'));
t('squeezes spaces, trims', () => assert.strictEqual(C.cleanText('  a \t\n b  ', 20), 'a b'));
t('multiline keeps max one blank line', () => assert.strictEqual(C.cleanText('a\r\n\r\n\r\n\r\nb  c', 50, true), 'a\n\nb c'));
t('cuts by code points, never splits emoji', () => { const s = C.cleanText('😀'.repeat(130), 120); assert.strictEqual(Array.from(s).length, 120); assert.ok(!/[\uD800-\uDBFF]$/.test(s)); });
t('NFC normalises', () => assert.strictEqual(C.cleanText('e\u0301', 5), '\u00e9'));
t('empty after cleaning', () => assert.strictEqual(C.cleanText('<b></b>  ', 5), ''));
t('mobile keeps digits and one leading +', () => assert.strictEqual(C.cleanMobile('+91 98765-43210+'), '+919876543210'));
t('mobile valid range', () => { assert.ok(C.validMobile('9876543210')); assert.ok(!C.validMobile('12345')); assert.ok(!C.validMobile('+1234567890123456')); });
t('email lower + trim', () => assert.strictEqual(C.cleanEmail('  Ram@X.COM '), 'ram@x.com'));
t('email shape', () => { assert.ok(C.validEmail('a@b.in')); assert.ok(!C.validEmail('a@b')); assert.ok(!C.validEmail('a b@c.in')); });
t('source whitelist', () => { assert.strictEqual(C.cleanSource('WA-Salem!'), 'wa-salem'); assert.strictEqual(C.cleanSource('!!!'), null); assert.strictEqual(C.cleanSource('x'.repeat(60)).length, 40); });
t('backoff within cap', () => { for (let a = 0; a < 10; a++) { const b = C.backoff(a); assert.ok(b >= 0 && b <= 5000); } });
console.log(n + ' passed, 0 failed');
