import { describe, expect, it } from 'vitest';
import { SECTIONS, buildDesignMd, readableTextColor } from './design-template.js';

describe('buildDesignMd', () => {
  it('needs a name and a primary color and says which is missing', () => {
    const result = buildDesignMd({ name: '  ', primary: '' });
    expect(result.ok).toBe(false);
    expect(Object.keys(result.errors).sort()).toEqual(['name', 'primary']);
    expect(buildDesignMd({ name: 'Acme', primary: '' }).errors.primary).toMatch(/primary/i);
    expect(buildDesignMd({ name: '', primary: '#112233' }).errors.name).toMatch(/name/i);
  });

  it('rejects colors that are not #RRGGBB', () => {
    const result = buildDesignMd({ name: 'A', primary: '#123', secondary: 'red' });
    expect(result.ok).toBe(false);
    expect(Object.keys(result.errors).sort()).toEqual(['primary', 'secondary']);
  });

  it('writes minimal answers with default fonts and a contrast-safe button', () => {
    const { ok, content } = buildDesignMd({ name: 'Acme', primary: '#2563eb' });
    expect(ok).toBe(true);
    expect(content.startsWith('---\nversion: alpha\nname: "Acme"\ncolors:\n  primary: "#2563EB"\n')).toBe(true);
    expect(content).not.toContain('secondary:');
    expect(content.match(/fontFamily: "Avenir Next"/g)).toHaveLength(2);
    expect(content).toContain('textColor: "#FFFFFF"');
    expect(content).toContain('backgroundColor: "{colors.primary}"');
  });

  it('uses dark text on a light primary', () => {
    expect(readableTextColor('#FFEB3B')).toBe('#111111');
    expect(readableTextColor('#0B1F3A')).toBe('#FFFFFF');
  });

  it('writes every optional color and font that was given', () => {
    const { content } = buildDesignMd({
      name: 'Acme',
      primary: '#111111',
      secondary: '#222222',
      tertiary: '#333333',
      neutral: '#F5F5F5',
      headingFont: 'Playfair Display',
      bodyFont: 'Lato',
    });
    for (const line of ['secondary: "#222222"', 'tertiary: "#333333"', 'neutral: "#F5F5F5"']) {
      expect(content).toContain(line);
    }
    expect(content).toContain('fontFamily: "Playfair Display"');
    expect(content).toContain('fontFamily: "Lato"');
  });

  it('lists the format sections in order, each with a prompt', () => {
    const { content } = buildDesignMd({ name: 'Acme', primary: '#2563EB' });
    const headings = [...content.matchAll(/^## (.+)$/gm)].map((match) => match[1]);
    expect(headings).toEqual(SECTIONS.map(([heading]) => heading));
    for (const [heading, prompt] of SECTIONS) expect(content).toContain(`## ${heading}\n\n${prompt}\n`);
  });

  it('keeps a name with quotes, colons and a newline inside one quoted scalar', () => {
    const name = 'Say "hi": a\nb';
    const { content } = buildDesignMd({ name, primary: '#2563EB', headingFont: 'A: "B"\nC' });
    expect(content).toContain(`name: ${JSON.stringify(name)}`);
    expect(content).toContain(`fontFamily: ${JSON.stringify('A: "B"\nC')}`);
    expect(content.split('\n')[2]).toBe(`name: ${JSON.stringify(name)}`);
  });
});
