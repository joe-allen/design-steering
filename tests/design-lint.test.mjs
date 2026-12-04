import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lintDesign } from './lint-helper.mjs';

test('the linter reports a low-contrast button with its ratio', () => {
  const report = lintDesign(`---
version: alpha
name: Contrast
colors:
  primary: "#4186F6"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#FFFFFF"
---

## Overview

Fixture.
`);
  const finding = report.findings.find(
    (item) => item.severity === 'warning' && item.path === 'components.button-primary',
  );
  assert.ok(finding, JSON.stringify(report.findings));
  assert.match(finding.message, /3\.52:1/);
  assert.equal(report.summary.errors, 0);
  assert.ok(report.summary.warnings >= 1);
});

test('the output has the shape the app parses', () => {
  const report = lintDesign('---\nversion: alpha\nname: Shape\n---\n\n## Overview\n\nx\n');
  assert.ok(Array.isArray(report.findings));
  for (const finding of report.findings) {
    assert.equal(typeof finding.severity, 'string');
    assert.equal(typeof finding.message, 'string');
  }
  for (const key of ['errors', 'warnings', 'infos']) assert.equal(typeof report.summary[key], 'number');
});
