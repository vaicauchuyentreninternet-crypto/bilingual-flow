import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const source = fs.readFileSync(path.join(root, 'translator.js'), 'utf8');

function createHarness({delay = 0} = {}) {
  const calls = {prepare: 0, translate: []};
  class MockChromeTranslator {
    static async availability() { return 'available'; }
    static async create({sourceLanguage, targetLanguage}) {
      calls.prepare += 1;
      return {
        async translate(text) {
          calls.translate.push({text, sourceLanguage, targetLanguage});
          if (delay) await new Promise(r => setTimeout(r, delay));
          return `[${targetLanguage}] ${text}`;
        },
        destroy() {}
      };
    }
  }
  const sandbox = {Translator: MockChromeTranslator, DOMException, Promise, setTimeout};
  sandbox.globalThis = sandbox;
  vm.runInNewContext(source, sandbox, {filename: 'translator.js'});
  return {engine: new sandbox.BilingualTranslator(), calls};
}

test('accepts Chrome Translator and reports available language pairs', async () => {
  const {engine} = createHarness();
  assert.equal(engine.supported(), true);
  assert.equal(await engine.availability('en', 'vi'), 'available');
});

test('translates both directions, caches repeat input, and avoids duplicate prepare', async () => {
  const {engine, calls} = createHarness();
  assert.equal(await engine.translate('Save changes', 'en', 'vi'), '[vi] Save changes');
  assert.equal(await engine.translate('Save changes', 'en', 'vi'), '[vi] Save changes');
  assert.equal(await engine.translate('Lưu thay đổi', 'vi', 'en'), '[en] Lưu thay đổi');
  assert.equal(calls.translate.length, 2);
  assert.equal(calls.prepare, 2);
  engine.destroy();
});

test('returns source unchanged for whitespace and same-language requests', async () => {
  const {engine, calls} = createHarness();
  assert.equal(await engine.translate('   ', 'en', 'vi'), '   ');
  assert.equal(await engine.translate('Nội dung', 'vi', 'vi'), 'Nội dung');
  assert.equal(calls.translate.length, 0);
});

test('supersedes a queued not-yet-running compose request with the same replaceKey', async () => {
  const {engine, calls} = createHarness({delay: 20});
  const first = engine.translate('First active task', 'en', 'vi');
  const obsolete = engine.translate('old draft', 'vi', 'en', {replaceKey: 'compose', priority: 80});
  const obsoleteCheck = assert.rejects(obsolete, {name: 'AbortError'});
  const updated = engine.translate('new draft', 'vi', 'en', {replaceKey: 'compose', priority: 80});
  await obsoleteCheck;
  assert.equal(await first, '[vi] First active task');
  assert.equal(await updated, '[en] new draft');
  assert.equal(calls.translate.some(x => x.text === 'old draft'), false);
  engine.destroy();
});

test('prioritizes urgent queued work after an active job', async () => {
  const {engine, calls} = createHarness({delay: 12});
  const running = engine.translate('active', 'en', 'vi');
  const low = engine.translate('page', 'en', 'vi', {priority: 1});
  const high = engine.translate('send', 'vi', 'en', {priority: 100});
  await Promise.all([running, low, high]);
  assert.deepEqual(calls.translate.map(x => x.text), ['active', 'send', 'page']);
  engine.destroy();
});

test('destroy rejects outstanding queued jobs', async () => {
  const {engine} = createHarness({delay: 20});
  const active = engine.translate('active', 'en', 'vi');
  const queued = engine.translate('queued', 'en', 'vi');
  const activeCheck = assert.rejects(active, {name: 'AbortError'});
  const queuedCheck = assert.rejects(queued, {name: 'AbortError'});
  engine.destroy();
  await Promise.all([activeCheck, queuedCheck]);
});
