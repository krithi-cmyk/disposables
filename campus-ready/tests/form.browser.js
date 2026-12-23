// Browser tests for the registration form, against a fake Supabase (no live data touched).
// Run: node campus-ready/tests/form.browser.js   (needs Playwright)
const { chromium } = require('playwright'); const assert = require('assert'); const path = require('path');
const PAGE = 'file://' + path.resolve(__dirname, '../index.html') + '?src=Test-Run';
(async () => {
  const b = await chromium.launch(); let pass = 0; const results = [];
  async function setup(fault) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p = await ctx.newPage();
    const db = { rows: [], inserts: 0 }; const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('**/rest/v1/**', async r => {
      const u = r.request().url();
      if (u.includes('campus_ready_join')) return r.fulfill({ status: 200, contentType: 'application/json', body: '"https://meet.google.com/abc-defg-hij"' });
      db.inserts++; const row = JSON.parse(r.request().postData());
      const mode = fault ? fault(db.inserts) : 'ok';
      if (mode === 'refuse') return r.abort('connectionrefused');
      if (mode === 'hang') return;   // never answers: page must time out
      if (db.rows.some(x => x.email === row.email)) return r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ code: '23505', message: 'duplicate key' }) });
      db.rows.push(row);
      if (mode === 'lost') return r.abort('connectionreset');   // stored, but the reply never arrives
      await new Promise(x => setTimeout(x, 300));
      return r.fulfill({ status: 201, body: '' });
    });
    await p.goto(PAGE); await p.waitForTimeout(300);
    return { p, db, errs, ctx };
  }
  async function fill(p, email = 'kay@x.com') {
    await p.fill('[name=full_name]', '  <b>Dr.</b>\u200B Kay  '); await p.selectOption('[name=role]', 'Principal or Dean');
    await p.fill('[name=college]', 'Bishop   Heber'); await p.fill('[name=mobile]', '98765 43210'); await p.fill('[name=email]', ' Kay@X.com ');
    await p.check('[name=consent]');
  }
  async function t(name, fn) { const s = Date.now(); try { await fn(); pass++; results.push('PASS ' + name + ' (' + (Date.now() - s) + ' ms)'); } catch (e) { results.push('FAIL ' + name + ': ' + e.message); } }

  await t('double-click and Enter spam make one insert', async () => {
    const { p, db, errs, ctx } = await setup(); await fill(p);
    await p.click('#sub', { clickCount: 2 }); await p.press('[name=email]', 'Enter'); await p.click('#sub', { force: true });
    await p.waitForSelector('#done', { state: 'visible' });
    assert.strictEqual(db.inserts, 1); assert.strictEqual(db.rows.length, 1); assert.deepStrictEqual(errs, []); await ctx.close();
  });
  await t('cleaned data is what gets sent', async () => {
    const { p, db, ctx } = await setup(); await fill(p); await p.click('#sub'); await p.waitForSelector('#done', { state: 'visible' });
    const r = db.rows[0];
    assert.strictEqual(r.full_name, 'Dr. Kay'); assert.strictEqual(r.college, 'Bishop Heber'); assert.strictEqual(r.mobile, '9876543210');
    assert.strictEqual(r.email, 'kay@x.com'); assert.strictEqual(r.source, 'test-run'); assert.strictEqual(r.question, null); await ctx.close();
  });
  await t('connection refused twice, then works: one row, success shown', async () => {
    const { p, db, ctx } = await setup(n => n <= 2 ? 'refuse' : 'ok'); await fill(p); await p.click('#sub');
    await p.waitForSelector('#done', { state: 'visible', timeout: 15000 });
    assert.strictEqual(db.rows.length, 1); assert.strictEqual(await p.textContent('#done h3'), "You're in"); await ctx.close();
  });
  await t('stored but reply lost: retry sees duplicate, still shows success, one row', async () => {
    const { p, db, ctx } = await setup(n => n === 1 ? 'lost' : 'ok'); await fill(p); await p.click('#sub');
    await p.waitForSelector('#done', { state: 'visible', timeout: 15000 });
    assert.strictEqual(db.rows.length, 1); assert.strictEqual(db.inserts, 2); assert.strictEqual(await p.textContent('#done h3'), "You're in"); await ctx.close();
  });
  await t('refused three times: friendly error, answers kept, button usable', async () => {
    const { p, db, ctx } = await setup(() => 'refuse'); await fill(p); await p.click('#sub');
    await p.waitForFunction(() => /No connection/.test(document.getElementById('msg').textContent), null, { timeout: 15000 });
    assert.strictEqual(db.rows.length, 0); assert.strictEqual(await p.inputValue('[name=college]'), 'Bishop   Heber'); assert.ok(await p.isEnabled('#sub')); await ctx.close();
  });
  await t('server hangs once: times out after 15 s, retry succeeds', async () => {
    const { p, db, ctx } = await setup(n => n === 1 ? 'hang' : 'ok'); await fill(p); await p.click('#sub');
    await p.waitForSelector('#done', { state: 'visible', timeout: 30000 }); assert.strictEqual(db.rows.length, 1); await ctx.close();
  });
  await t('already registered email shows "already in" with join link', async () => {
    const { p, db, ctx } = await setup(); db.rows.push({ email: 'kay@x.com' }); await fill(p); await p.click('#sub');
    await p.waitForSelector('#done', { state: 'visible' }); assert.strictEqual(await p.textContent('#done h3'), "You're already in");
    assert.ok(await p.isVisible('#join')); await ctx.close();
  });
  await t('draft survives reload, cleared after registering', async () => {
    const { p, ctx } = await setup(); await p.fill('[name=college]', 'Draft College'); await p.fill('[name=question]', 'Keep me'); await p.waitForTimeout(600);
    await p.reload(); await p.waitForTimeout(300);
    assert.strictEqual(await p.inputValue('[name=college]'), 'Draft College'); assert.strictEqual(await p.inputValue('[name=question]'), 'Keep me');
    await fill(p); await p.click('#sub'); await p.waitForSelector('#done', { state: 'visible' });
    assert.strictEqual(await p.evaluate(() => localStorage.getItem('cr27-draft')), null); await ctx.close();
  });
  await t('errors: polite live region, aria-invalid, focus on the field', async () => {
    const { p, ctx } = await setup(); await fill(p); await p.fill('[name=mobile]', '123'); await p.click('#sub');
    assert.strictEqual(await p.getAttribute('#msg', 'role'), 'status');
    assert.strictEqual(await p.getAttribute('[name=mobile]', 'aria-invalid'), 'true');
    assert.strictEqual(await p.getAttribute('[name=mobile]', 'aria-describedby'), 'msg');
    assert.strictEqual(await p.evaluate(() => document.activeElement.name), 'mobile');
    await p.type('[name=mobile]', '4'); assert.strictEqual(await p.getAttribute('[name=mobile]', 'aria-invalid'), null); await ctx.close();
  });
  await b.close(); console.log(results.join('\n')); console.log(pass + ' passed, ' + (results.length - pass) + ' failed');
  process.exit(results.length - pass ? 1 : 0);
})();
