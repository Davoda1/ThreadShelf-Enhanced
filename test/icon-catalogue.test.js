import assert from 'node:assert/strict';
import test from 'node:test';
import { iconShapes, nativeRoutes, lucideRoutes, lightRoutes, vendorRoutes } from '../client/src/enhanced-renderer/official-icon-data.js';
import { createOfficialIcon, resolveOfficialIcon } from '../client/src/enhanced-renderer/official-icons.js';

const document = {
  createElement: tag => ({ tag }),
  createElementNS: (_, tag) => ({
    tag, attributes: {}, classList: { add() {} }, append() {},
    setAttribute(name, value) { this.attributes[name] = value; },
    setAttributeNS(_, name, value) { this.attributes[name] = value; },
  }),
  createTextNode: value => value,
};

test('public geometry is bounded and retains explicit name precedence', () => {
  assert.equal(iconShapes.length, 2280);
  assert.equal(Object.keys(lucideRoutes).length, 1737);
  assert.equal(Object.values(nativeRoutes).filter(i => i >= 0).length, 743);
  assert.equal(Object.values(lightRoutes).filter(i => i === -1).length, 8);
  assert.equal(Object.values(vendorRoutes).filter(i => i === -1).length, 32);
  assert.doesNotMatch(JSON.stringify(iconShapes), /data:image|base64,/i);

  for (const [name, weight] of [['star', 'regular'], ['Star', 'regular'], ['calendar', 'light'],
    ['vendor:kakao:komi', 'normal'], ['vendor:evernote:bell', 'normal']]) {
    const budget = { remaining: 4000 };
    const icon = createOfficialIcon(document, name, weight, budget);
    assert.equal(icon.tag, 'span');
    assert.equal(icon.textContent, name);
    assert.equal(budget.remaining, 4000);
  }
  assert.equal(resolveOfficialIcon('star'), 'star');
  assert.equal(resolveOfficialIcon('lucide:star'), 'lucide:star');
  const budget = { remaining: iconShapes[lucideRoutes.star][0] };
  const rendered = createOfficialIcon(document, 'lucide:star', 'normal', budget);
  assert.equal(rendered.tag, 'svg');
  assert.equal(rendered.attributes['data-icon-route'], 'lucide:star');
  assert.equal(budget.remaining, 0);
  assert.equal(createOfficialIcon(document, 'lucide:star', 'normal', budget).textContent, 'lucide:star');
  assert.equal(createOfficialIcon(document, 'calendar', 'regular', { remaining: 65536 }).tag, 'svg');
  assert.equal(createOfficialIcon(document, 'new-unknown-icon', 'regular'), null);
});
