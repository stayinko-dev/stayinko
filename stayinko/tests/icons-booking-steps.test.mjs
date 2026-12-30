import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const app=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../dist/design-system.css',import.meta.url),'utf8');
test('lucide icons inline, no CDN',()=>{assert.match(app,/lucidePaths/);assert.match(app,/navIcon\('home'\)/);assert.doesNotMatch(app,/unpkg.*lucide|cdn.*lucide/i)});
test('booking steps',()=>{assert.match(app,/booking-steps/);assert.match(app,/1\. \$\{t\('Dates'\)\}/)});
test('focus states',()=>{assert.match(css,/aria-invalid/);assert.match(css,/:disabled/)});
