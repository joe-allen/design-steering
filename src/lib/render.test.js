import { describe, expect, test, vi } from 'vitest';
import { MIN_VIEWER_PIN_DIAMETER_PX, fitPins, handleCritiqueClick, renderCritique, threadLink } from './render.js';

const toUrl = (path) => `asset://localhost/${encodeURIComponent(path)}`;
const render = (markdown) => renderCritique(markdown, { runDir: '/data/runs/home-design-critique', toUrl });
const dom = (html) => {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content;
};

describe('renderCritique', () => {
  test('a normal run keeps headings, checklist items, resolved markers and its frame image', () => {
    const html = render(
      [
        '# Design critique',
        '',
        '<a href="./screens/1-frame-a.png"><img src="./screens/1-frame-a.png" alt="Frame 1" style="max-width: 700px;"></a>',
        '',
        '- [ ] **1**: Make this bigger [Resolved]',
      ].join('\n'),
    );
    const content = dom(html);
    expect(content.querySelector('h1').textContent).toBe('Design critique');
    expect(content.querySelector('li').textContent).toContain('Make this bigger [Resolved]');
    expect(content.querySelector('input[type=checkbox]')).toBeTruthy();
    const image = content.querySelector('img');
    expect(image.getAttribute('src')).toBe(toUrl('/data/runs/home-design-critique/screens/clean/1-frame-a.png'));
    expect(image.hasAttribute('style')).toBe(false);
    expect(content.querySelector('a')).toBeNull();
    expect(image.parentElement.matches('button.image-zoom[type=button] > span.screen-image')).toBe(true);
    expect(image.closest('button').getAttribute('aria-label')).toBe('View Frame 1 full size');
  });

  test('a linked image stays a link instead of becoming a zoom button', () => {
    const content = dom(render('[![Frame 1](./screens/1-a.png)](https://www.figma.com/design/x)'));
    expect(content.querySelector('img').closest('a').getAttribute('href')).toBe('https://www.figma.com/design/x');
    expect(content.querySelector('.image-zoom')).toBeNull();
  });

  test('each image paragraph and the comment list after it are grouped in a frame', () => {
    const content = dom(
      render(
        [
          '# Design critique',
          '[![Frame 1](./screens/1-a.png)](https://www.figma.com/design/x)',
          '- [ ] **1**: First',
          '![Frame 2](./screens/2-b.png)',
          '## General comments',
          '- [ ] **2**: Second',
        ].join('\n\n'),
      ),
    );
    const layout = [...content.children].map((el) =>
      el.className === 'screen' ? `screen(${[...el.children].map((child) => child.tagName).join('+')})` : el.tagName,
    );
    expect(layout).toEqual(['H1', 'screen(P+UL)', 'P', 'H2', 'UL']);
    expect(content.querySelector('.screen img').alt).toBe('Frame 1');
    expect(content.querySelector('.screen li').textContent).toContain('First');
  });

  test('script tags and event handlers are removed', () => {
    const html = render(
      [
        '- [ ] **1**: <script>window.__pwned = true</script>hello',
        '',
        '<img src="./screens/1-a.png" onerror="window.__pwned = true">',
        '',
        '<div onclick="window.__pwned = true"><iframe src="https://evil.example"></iframe>text</div>',
        '',
        '<a href="javascript:alert(1)" onmouseover="alert(1)">click</a>',
      ].join('\n'),
    );
    expect(html).not.toMatch(/<script|onerror|onclick|onmouseover|<iframe|javascript:/i);
    expect(html).toContain('hello');
    expect(globalThis.__pwned).toBeUndefined();
  });

  test("images that are not the run's own frames are removed", () => {
    const html = render(
      [
        '![remote](https://evil.example/x.png)',
        '![scheme-relative](//evil.example/x.png)',
        '<img src="data:image/png;base64,AAAA">',
        '<img src="file:///etc/passwd">',
        '<img src="./screens/../../secret.png">',
        '<img src="./_frames/old.png">',
        '<img src="./screens/ok.png">',
      ].join('\n\n'),
    );
    const sources = [...dom(html).querySelectorAll('img')].map((image) => image.getAttribute('src'));
    expect(sources).toEqual([toUrl('/data/runs/home-design-critique/screens/clean/ok.png')]);
  });

  test('only http(s) links keep their href', () => {
    const content = dom(render('[site](https://example.com) and [bad](javascript:alert(1)) and [rel](./other.md)'));
    const hrefs = [...content.querySelectorAll('a')].map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(['https://example.com', null, null]);
    expect(content.querySelector('a').getAttribute('rel')).toBe('noopener noreferrer');
  });

  test('untrusted inputs cannot edit or imitate enabled thread controls', () => {
    const content = dom(render('<input type="checkbox">\n\n<input type="text" value="editable">'));
    expect(content.querySelector('input[type=checkbox]').disabled).toBe(true);
    expect(content.querySelector('input[type=text]')).toBeNull();
  });
});

describe('pin overlay', () => {
  const pin = (number, cx, cy) => ({ number, cx, cy, r: 27, stroke: 2, fontSize: 26.88, textY: cy + 9.408 });
  const pins = { images: { '1-a.png': { width: 200, height: 100, pins: [pin('1', 28, 28), pin('12', 100, 50)] } } };
  const withPins = (markdown, data = pins) =>
    dom(renderCritique(markdown, { runDir: '/data/runs/home-design-critique', toUrl, pins: data }));
  const circles = (svg) =>
    [...svg.querySelectorAll('circle')].map((circle, i) => ({
      cx: circle.getAttribute('cx'),
      cy: circle.getAttribute('cy'),
      r: circle.getAttribute('r'),
      fill: circle.getAttribute('fill'),
      stroke: circle.getAttribute('stroke'),
      strokeWidth: circle.getAttribute('stroke-width'),
      number: svg.querySelectorAll('text')[i].textContent,
      textY: svg.querySelectorAll('text')[i].getAttribute('y'),
    }));

  test('draws each pin over the clean image with the geometry from the pin data', () => {
    const content = withPins('![Frame 1](./screens/1-a.png)');
    const wrapper = content.querySelector('.screen-image');
    expect(wrapper.querySelector('img').getAttribute('src')).toBe(
      toUrl('/data/runs/home-design-critique/screens/clean/1-a.png'),
    );
    const svg = wrapper.querySelector('svg.pin-overlay');
    expect(svg.getAttribute('viewBox')).toBe('0 0 200 100');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    const common = { r: '27', fill: '#2EA5F7', stroke: '#fff', strokeWidth: '2' };
    expect(circles(svg)).toEqual([
      { cx: '28', cy: '28', ...common, number: '1', textY: String(28 + 9.408) },
      { cx: '100', cy: '50', ...common, number: '12', textY: String(50 + 9.408) },
    ]);
    expect(svg.querySelector('text').getAttribute('font-size')).toBe('26.88');
  });

  test('an image without pin data, or a run without any, is shown clean with no overlay', () => {
    for (const data of [pins, null, undefined]) {
      const content = withPins('![Frame 2](./screens/2-b.png)', data);
      expect(content.querySelector('img').getAttribute('src')).toBe(
        toUrl('/data/runs/home-design-critique/screens/clean/2-b.png'),
      );
      expect(content.querySelector('svg')).toBeNull();
    }
  });

  test('pins with markup or invalid values are skipped and nothing from them becomes markup', () => {
    const hostile = {
      images: {
        '1-a.png': {
          width: 200,
          height: 100,
          pins: [
            pin('<img src=x onerror="window.__pwned = true">', 10, 10),
            { ...pin('2', 10, 10), cx: '10" onload="window.__pwned = true' },
            pin('3', 50, 50),
          ],
        },
      },
    };
    const content = withPins('![Frame 1](./screens/1-a.png)', hostile);
    expect(content.querySelectorAll('img')).toHaveLength(1);
    expect([...content.querySelectorAll('text')].map((text) => text.textContent)).toEqual(['3']);
    expect(content.querySelector('[onerror], [onload]')).toBeNull();
    expect(globalThis.__pwned).toBeUndefined();
  });

  test('pins never shrink below the minimum on-screen size and keep their centre', () => {
    const wide = {
      images: { '1-a.png': { width: 2000, height: 1000, pins: [pin('1', 1000, 500), pin('2', 28, 28)] } },
    };
    const wrapper = withPins('![Frame 1](./screens/1-a.png)', wide).querySelector('.screen-image');
    const shownAt = (px) => {
      Object.defineProperty(wrapper, 'clientWidth', { configurable: true, value: px });
      fitPins(wrapper);
      return [...wrapper.querySelectorAll('circle')].map((circle) => ({
        cx: Number(circle.getAttribute('cx')),
        cy: Number(circle.getAttribute('cy')),
        // On-screen diameter including the outline.
        shown: ((2 * Number(circle.getAttribute('r')) + Number(circle.getAttribute('stroke-width'))) * px) / 2000,
        fontSize: Number(wrapper.querySelectorAll('text')[0].getAttribute('font-size')),
      }));
    };

    // At 500px wide a 56px pin would be 14px, so it is enlarged to the minimum.
    const [centre, corner] = shownAt(500);
    expect(centre).toMatchObject({ cx: 1000, cy: 500 });
    expect(centre.shown).toBeCloseTo(MIN_VIEWER_PIN_DIAMETER_PX);
    expect(centre.fontSize).toBeCloseTo((26.88 * MIN_VIEWER_PIN_DIAMETER_PX) / 14);
    // The enlarged corner pin is pulled back inside the image.
    const outer = (28 * MIN_VIEWER_PIN_DIAMETER_PX) / 14;
    expect(corner.cx).toBeCloseTo(outer);
    expect(corner.cy).toBeCloseTo(outer);

    // Shown at full size, the pins return to their exported size.
    const [full] = shownAt(2000);
    expect(full).toMatchObject({ cx: 1000, cy: 500, shown: 56, fontSize: 26.88 });
  });

  test('SVG in the Markdown itself is still removed', () => {
    const content = withPins(
      '<svg><circle r="5"/><script>window.__pwned = true</script></svg>\n\n![Frame 1](./screens/1-a.png)',
    );
    expect(content.querySelectorAll('svg')).toHaveLength(1);
    expect(content.querySelector('svg').closest('.screen-image')).toBeTruthy();
    expect(content.querySelectorAll('circle')).toHaveLength(2);
    expect(globalThis.__pwned).toBeUndefined();
  });
});

describe('handleCritiqueClick', () => {
  const click = (html) => {
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.append(host);
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    const openExternal = vi.fn();
    host.addEventListener('click', (e) => handleCritiqueClick(e, openExternal));
    host.querySelector('[data-target]').dispatchEvent(event);
    host.remove();
    return { event, openExternal };
  };

  test('external links open in the system browser and never navigate', () => {
    const { event, openExternal } = click('<a href="https://example.com"><span data-target>go</span></a>');
    expect(event.defaultPrevented).toBe(true);
    expect(openExternal).toHaveBeenCalledWith('https://example.com');
  });

  test('thread links preserve a matching snapshot permalink but reject another file or root', () => {
    const destination = 'https://www.figma.com/design/FILE/branch/BRANCH/page?node-id=1-1';
    const thread = { rootId: 'root', link: 'https://www.figma.com/file/BRANCH?node-id=2%3A2#root' };
    expect(threadLink(destination, 'BRANCH', thread)).toBe(thread.link);
    expect(threadLink(destination, 'BRANCH', { ...thread, link: thread.link.replace('BRANCH', 'OTHER') })).toBe(
      `${destination}#root`,
    );
    expect(threadLink(destination, 'BRANCH', { ...thread, link: thread.link.replace('#root', '#other') })).toBe(
      `${destination}#root`,
    );
  });

  test('other links do nothing', () => {
    const { event, openExternal } = click('<a><img data-target></a>');
    expect(event.defaultPrevented).toBe(true);
    expect(openExternal).not.toHaveBeenCalled();
  });

  test('clicking a zoom button opens that image and does not open a link', () => {
    const host = document.createElement('div');
    host.innerHTML =
      '<button class="image-zoom"><span class="screen-image"><img src="asset://frame.png" alt="Frame 1"><svg class="pin-overlay"></svg></span></button>';
    const openExternal = vi.fn();
    const openImage = vi.fn();
    host.addEventListener('click', (e) => handleCritiqueClick(e, openExternal, openImage));
    host.querySelector('img').click();
    expect(openImage).toHaveBeenCalledWith({
      html: host.querySelector('.screen-image').outerHTML,
      alt: 'Frame 1',
      opener: host.querySelector('button'),
    });
    expect(openExternal).not.toHaveBeenCalled();
  });

  test('clicks outside links are left alone', () => {
    const { event, openExternal } = click('<p data-target>text</p>');
    expect(event.defaultPrevented).toBe(false);
    expect(openExternal).not.toHaveBeenCalled();
  });
});
