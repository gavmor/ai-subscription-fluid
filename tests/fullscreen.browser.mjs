import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const profile = await mkdtemp(path.join(tmpdir(), 'flow-chrome-'));
const chrome = spawn('chromium', ['--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--remote-debugging-port=9227', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws;
try {
  let tabs;
  for (let i = 0; i < 50; i++) {
    try { tabs = await (await fetch('http://127.0.0.1:9227/json')).json(); break; } catch { await sleep(100); }
  }
  assert(tabs, 'Chromium debugging port unavailable');
  ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = event => { const msg = JSON.parse(event.data); if (msg.id && pending.has(msg.id)) { const [resolve, reject] = pending.get(msg.id); pending.delete(msg.id); msg.error ? reject(Error(msg.error.message)) : resolve(msg.result); } };
  const send = (method, params = {}) => new Promise((resolve, reject) => { const n = ++id; pending.set(n, [resolve, reject]); ws.send(JSON.stringify({ id: n, method, params })); });
  const evaluate = async expression => { const result = await send('Runtime.evaluate', { expression, returnByValue: true }); if (result.exceptionDetails) throw Error(result.exceptionDetails.text); return result.result.value; };
  const click = async expression => { const box = await evaluate(`(() => { const e = ${expression}; if (!e) return null; e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`); assert(box, `missing element: ${expression}`); await send('Input.dispatchMouseEvent', { type:'mousePressed', ...box, button:'left', clickCount:1 }); await send('Input.dispatchMouseEvent', { type:'mouseReleased', ...box, button:'left', clickCount:1 }); await sleep(300); };
  await send('Page.navigate', { url:'http://127.0.0.1:5173/' }); await sleep(1500);
  await click("[...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='Continuous flow')");
  await click("[...document.querySelectorAll('.flow-controls button')].find(e=>e.textContent.trim()==='Full screen')");
  assert.equal(await evaluate("document.fullscreenElement?.className"), 'flow-wrap', 'browser did not enter fullscreen');
  assert.equal(await evaluate("(() => { const c = document.querySelector('.flow-wrap canvas'); return c.width === window.innerWidth && c.height === window.innerHeight; })()"), true, 'fullscreen did not resize canvas buffer to viewport');
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.flow-controls')).display"), 'none', 'page controls must be hidden');
  const text = await evaluate("document.querySelector('.flow-wrap .lil-gui')?.textContent");
  assert(text, 'fullscreen flow menu missing');
  for (const label of ['Model','Relative flow rate','Inlet velocity','Running','Exit full screen']) assert(text.includes(label), `missing ${label}`);
  await evaluate("(() => { const e=document.querySelector('.flow-wrap .lil-gui select'); e.selectedIndex=1; e.dispatchEvent(new Event('change',{bubbles:true})); })()");
  await click("document.querySelector('.flow-wrap .lil-gui input[type=checkbox]')");
  await click("[...document.querySelectorAll('.flow-wrap .lil-gui button')].find(e=>e.textContent.trim()==='Exit full screen')");
  assert.equal(await evaluate('document.fullscreenElement'), null, 'exit failed');
  assert.equal(await evaluate("(() => { const c = document.querySelector('.flow-wrap canvas'); return c.width === 760 && c.height === 500; })()"), true, 'exiting fullscreen did not restore 760x500 canvas');
  assert.equal(await evaluate("!!document.querySelector('.flow-wrap .lil-gui')"), false, 'menu not removed');
  assert.equal(await evaluate("document.querySelector('.flow-controls select').value"), '1', 'model not preserved');
  assert.equal(await evaluate("!![...document.querySelectorAll('.flow-controls button')].find(e=>e.textContent.trim()==='Play')"), true, 'running state not preserved');
  await click("[...document.querySelectorAll('.flow-controls button')].find(e=>e.textContent.trim()==='Full screen')");
  assert.equal(await evaluate("document.querySelector('.flow-wrap .lil-gui select').selectedIndex"), 1, 'model not restored on re-entry');
  assert.equal(await evaluate("document.querySelector('.flow-wrap .lil-gui input[type=checkbox]').checked"), false, 'running state not restored on re-entry');
  await evaluate('document.exitFullscreen()');
  await sleep(400);
  assert.equal(await evaluate('document.fullscreenElement'), null, 'browser-initiated exit failed');
  assert.equal(await evaluate("!!document.querySelector('.flow-wrap .lil-gui')"), false, 'browser-initiated exit did not clean up menu');
  console.log('PASS: Chromium fullscreen entry, menu controls, both exit paths, and state persistence');
} finally { ws?.close(); chrome.kill(); await sleep(300); await rm(profile, { recursive:true, force:true }); }
