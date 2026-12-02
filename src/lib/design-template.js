// Builds a DESIGN.md from a few answers. Every string goes through JSON.stringify, whose output is
// also a valid YAML double-quoted scalar, so a name can never break the front matter.

const HEX = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_FONT = 'Avenir Next';

export const SECTIONS = [
  ['Overview', 'Describe the brand personality and the feel the interface should give.'],
  ['Colors', 'Explain what each color is for and when to use it.'],
  ['Typography', 'Explain how the headings and body text are used.'],
  ['Layout', 'Describe the grid, spacing and how content is arranged.'],
  ['Elevation & Depth', 'Describe how layers, shadows and borders show hierarchy.'],
  ['Shapes', 'Describe corner rounding and the shapes used.'],
  ['Motion & Micro-interaction', 'Describe how transitions and animations should feel.'],
  ['Voice & Content Strategy', 'Describe the tone of voice and how copy should be written.'],
  ['Components', 'Describe how buttons, inputs and other components look and behave.'],
  ["Do's and Don'ts", 'List what to do and what to avoid.'],
];

const COLOR_FIELDS = [
  ['primary', 'Primary color'],
  ['secondary', 'Secondary color'],
  ['tertiary', 'Tertiary color'],
  ['neutral', 'Neutral color'],
];

function channel(value) {
  const unit = value / 255;
  return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((index) => channel(parseInt(hex.slice(index, index + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** White or near-black, whichever reads better on the given background. */
export function readableTextColor(background) {
  return contrast(background, '#FFFFFF') >= contrast(background, '#111111') ? '#FFFFFF' : '#111111';
}

/**
 * @param {{name?: string, primary?: string, secondary?: string, tertiary?: string, neutral?: string,
 *   headingFont?: string, bodyFont?: string}} answers
 * @returns {{ok: true, content: string} | {ok: false, errors: Record<string, string>}}
 */
export function buildDesignMd(answers) {
  const text = (value) => (typeof value === 'string' ? value.trim() : '');
  const name = text(answers.name);
  const colors = {};
  const errors = {};
  if (!name) errors.name = 'Enter a design name.';
  for (const [key, label] of COLOR_FIELDS) {
    const value = text(answers[key]);
    if (!value) {
      if (key === 'primary') errors.primary = 'Choose a primary color.';
    } else if (HEX.test(value)) {
      colors[key] = value.toUpperCase();
    } else {
      errors[key] = `${label} must look like #1A2B3C.`;
    }
  }
  if (Object.keys(errors).length) return { ok: false, errors };

  const headingFont = text(answers.headingFont) || DEFAULT_FONT;
  const bodyFont = text(answers.bodyFont) || DEFAULT_FONT;
  const q = JSON.stringify;
  const lines = [
    '---',
    'version: alpha',
    `name: ${q(name)}`,
    'colors:',
    ...Object.entries(colors).map(([key, value]) => `  ${key}: ${q(value)}`),
    'typography:',
    '  h1:',
    `    fontFamily: ${q(headingFont)}`,
    '    fontSize: 32px',
    '    fontWeight: 700',
    '    lineHeight: 1.2',
    '  body-md:',
    `    fontFamily: ${q(bodyFont)}`,
    '    fontSize: 16px',
    '    fontWeight: 400',
    '    lineHeight: 1.5',
    'rounded:',
    '  sm: 4px',
    '  md: 8px',
    'spacing:',
    '  sm: 8px',
    '  md: 16px',
    'components:',
    '  button-primary:',
    '    backgroundColor: "{colors.primary}"',
    `    textColor: ${q(readableTextColor(colors.primary))}`,
    '    typography: "{typography.body-md}"',
    '    rounded: "{rounded.sm}"',
    '    padding: 12px',
    '---',
    '',
  ];
  const body = SECTIONS.map(([heading, prompt]) => `## ${heading}\n\n${prompt}\n`).join('\n');
  return { ok: true, content: `${lines.join('\n')}\n${body}` };
}
