#!/usr/bin/env node
/** Basic no-dependency source, metadata and packaging checks. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fail = (reason) => { console.error(`FAIL: ${reason}`); process.exitCode = 1; };
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const file = (relative) => {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative) || relative.includes('..')) {
    fail(`Invalid referenced path: ${JSON.stringify(relative)}`); return;
  }
  if (!fs.existsSync(path.join(root, relative))) fail(`Missing required file: ${relative}`);
};

if (manifest.manifest_version !== 3) fail('Expected Chrome Manifest V3');
if (manifest.version !== pkg.version) fail(`Manifest ${manifest.version} != package ${pkg.version}`);
if (Number(manifest.minimum_chrome_version) < 138) fail('Chrome Translator feature check requires updated version policy');
file(manifest.background?.service_worker);
file(manifest.action?.default_popup);
for (const value of Object.values(manifest.icons ?? {})) file(value);
for (const value of Object.values(manifest.action?.default_icon ?? {})) file(value);
for (const script of manifest.content_scripts ?? []) {
  for (const value of [...(script.js || []), ...(script.css || [])]) file(value);
}
for (const grant of manifest.web_accessible_resources || []) for (const value of grant.resources || []) file(value);

for (const htmlName of ['popup.html', 'setup.html', 'offscreen.html']) {
  const content = fs.readFileSync(path.join(root, htmlName), 'utf8');
  for (const match of content.matchAll(/<(?:script|link)[^>]+(?:src|href)=["']([^"']+)["']/g)) {
    if (/^https?:\/\//i.test(match[1])) fail(`Unexpected remote script/stylesheet in ${htmlName}`);
    if (!match[1].startsWith('data:')) file(match[1]);
  }
}

const jsFiles = [
  'background.js', 'content.js', 'offscreen.js', 'popup.js', 'setup.js',
  'translator.js', 'scripts/check.mjs',
];
for (const name of jsFiles) {
  file(name);
  const result = spawnSync(process.execPath, ['--check', path.join(root, name)], {encoding: 'utf8'});
  if (result.status !== 0) fail(`JS syntax error in ${name}: ${result.stderr?.trim()}`);
}
const runtimeJS = ['background.js', 'content.js', 'offscreen.js', 'popup.js', 'setup.js', 'translator.js'];
for (const name of runtimeJS) {
  const content = fs.readFileSync(path.join(root, name), 'utf8');
  if (/\b(?:eval|new\s+Function)\s*\(/.test(content)) fail(`Unsafe dynamic execution in ${name}`);
  if (/https?:\/\//.test(content)) fail(`Review unexpected remote URL in ${name}`);
}
if (!process.exitCode) console.log(`PASS: Manifest V3 v${manifest.version}, assets, local scripts, JS syntax, remote-code review.`);
