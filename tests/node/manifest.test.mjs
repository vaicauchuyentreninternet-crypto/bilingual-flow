import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

test('manifest version matches package and uses Manifest V3', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, pkg.version);
  assert.ok(manifest.minimum_chrome_version);
});

test('extension has required local files and no declared remote host permissions', () => {
  const relativePaths = [
    manifest.background.service_worker,
    manifest.action.default_popup,
    ...Object.values(manifest.icons),
    ...manifest.content_scripts.flatMap(x => [...x.js, ...(x.css || [])]),
    ...manifest.web_accessible_resources.flatMap(x => x.resources),
  ];
  for (const file of relativePaths) assert.ok(fs.existsSync(path.join(root, file)), `Missing ${file}`);
  assert.ok(!manifest.host_permissions?.some(x => /https?:\/\//.test(x)));
});
