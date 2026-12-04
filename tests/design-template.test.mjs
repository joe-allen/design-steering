import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDesignMd } from '../src/lib/design-template.js';
import { lintDesign } from './lint-helper.mjs';

function generated(answers) {
  const result = buildDesignMd(answers);
  assert.equal(result.ok, true);
  return lintDesign(result.content);
}

test('a minimal generated DESIGN.md has no lint errors', () => {
  const report = generated({ name: 'Acme', primary: '#2563EB' });
  assert.equal(report.summary.errors, 0, JSON.stringify(report.findings));
});

test('a fully filled generated DESIGN.md has no lint errors', () => {
  const report = generated({
    name: 'Say "hi": a\nb',
    primary: '#FFEB3B',
    secondary: '#6C7278',
    tertiary: '#B8422E',
    neutral: '#F7F5F2',
    headingFont: 'Playfair Display',
    bodyFont: 'Lato',
  });
  assert.equal(report.summary.errors, 0, JSON.stringify(report.findings));
});

test('generated sections are in the order the linter expects', () => {
  const report = generated({ name: 'Acme', primary: '#2563EB' });
  assert.equal(
    report.findings.some((finding) => finding.rule === 'section-order'),
    false,
  );
});
