// Run from any directory with node --test .github/tests/offers.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const json = name => JSON.parse(read('flooring-tools/' + name + '.json'));
const schema = html => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const catalogue = json('offers');
const cuts = read('cutting-plan-software/index.html');
const quotes = read('flooring-quoting-software/index.html');
const guide = read('flooring-tools/index.html');

test('the assistant setup guide offers a pack check without access to office records', () => {
  const page = read('ai-assistants/index.html');
  const section = id => page.split('<section aria-labelledby="' + id + '">')[1]?.split('</section>')[0] || '';
  for (const app of ['chatgpt','grok']) {
    assert.match(section(app), /Use flooring tools/);
    assert.match(section(app), /href="#flooring"/);
  }
  const pack = section('flooring');
  assert.match(pack, /Use flooring tools/);
  assert.match(pack, /Include my products/);
  assert.match(pack, /id="pack-request"[^>]*>[^<]*KP99/);
  assert.match(pack, /id="copy-pack" type="button" hidden/);
  assert(page.includes("enableCopy('pack-request', 'copy-pack', 'pack-status'"));
  assert.match(pack, /https:\/\/app\.billybot\.ai\/chat\/companion/);
  assert.match(pack, /Connected apps/);
  assert.doesNotMatch(pack, /Look up business records|Ask Billy to do work/);
});

test('each route has a visible price or eligibility, an example and a working destination', () => {
  const entries = schema(guide).itemListElement;
  assert.equal(catalogue.offers.length, 4);
  assert.equal(new Set(catalogue.offers.map(o => o.id)).size, 4);
  assert.equal(entries.length, catalogue.offers.length);
  for (const o of catalogue.offers) {
    const entry = entries.find(e => e.name === o.name);
    assert.equal(entry.url, o.url);
    assert(guide.includes('id="' + new URL(entry['@id']).hash.slice(1) + '"'));
    assert(guide.includes('href="' + (o.start ?? o.url).replace('https://billybot.ai/', '/') + '"'));
    const page = new URL(o.guide);
    const html = read(page.pathname.slice(1) + 'index.html');
    assert(html.includes('id="' + page.hash.slice(1) + '"'));
    assert(schema(html)['@graph'].find(m => m['@type'] === 'WebPage').mentions.some(m => m['@id'] === entry['@id']));
    assert(html.includes(o.worked_example));
    assert(read(new URL(o.worked_example).pathname.slice(1)).length);
    if (o.price) {
      assert.equal(o.price.amount, entry.priceSpecification.price);
      assert.equal(o.price.currency, entry.priceSpecification.priceCurrency);
      assert(guide.includes('£' + o.price.amount));
      assert(html.includes('£' + o.price.amount));
    }
  }
  const [planner, api, office, connector] = catalogue.offers;
  assert.equal(new URL(planner.start).hostname, 'floorcut.co.uk');
  assert.equal(new URL(office.start).hostname, 'app.billybot.ai');
  assert.equal(api.test.price, 'Free');
  assert.equal(api.price, undefined);
  assert.equal(connector.price, undefined);
  assert(!/data-app-signup[^>]*>Try FloorCut/.test(cuts));
  assert(!/£99\b|per.job|\/api\/internal|service_role/i.test(guide + JSON.stringify(catalogue)));
});

test('recorded API example fits the order and the room dimensions agree', () => {
  const request = json('cutting-plan-request');
  const { response_excerpt: answer } = json('cutting-plan-example');
  const group = answer.groups[0], roll = group.rolls[0];
  assert.equal(answer.totals.rooms, request.rooms.length);
  const area = request.rooms.reduce((a,{rectangle:r}) => a + r.length_m * r.width_m, 0);
  assert.equal(+area.toFixed(2), answer.totals.net_m2);
  assert.equal(roll.roll_width_mm, request.defaults.roll_width_m * 1000);
  assert.equal(roll.roll_length_mm, group.roll_length_required_m * 1000);
  assert(cuts.includes(group.roll_length_required_m.toFixed(2) + ' m to order'));
  for (const [i, p] of roll.pieces.entries()) {
    assert(cuts.includes((p.across_mm / 1000).toFixed(2) + ' × ' + (p.along_mm / 1000).toFixed(2) + ' m'));
    assert(p.x_mm >= 0 && p.y_mm >= 0 && p.x_mm + p.across_mm <= roll.roll_width_mm && p.y_mm + p.along_mm <= roll.roll_length_mm);
    for (const q of roll.pieces.slice(0, i)) {
      assert(p.x_mm >= q.x_mm + q.across_mm || q.x_mm >= p.x_mm + p.across_mm ||
        p.y_mm >= q.y_mm + q.along_mm || q.y_mm >= p.y_mm + p.along_mm);
    }
  }
});

test('changing just the hall alters only adhesive and the total', () => {
  const ex = json('quote-example');
  const rates = ex.example_rates_per_m2;
  const sum = rooms => rooms.reduce((n, r) => n + r.area_m2, 0);
  for (const [stage, attr] of [['initial', 'both'], ['revised', 'click']]) {
    const charge = ex[stage];
    assert.equal(charge.adhesive_m2, sum(ex.rooms.filter(r => r[stage] === 'glue_down')));
    assert.equal(charge.adhesive, charge.adhesive_m2 * rates.adhesive);
    assert.equal(charge.lvt, sum(ex.rooms) * rates.lvt);
    assert.equal(charge.fitting, sum(ex.rooms) * rates.fitting);
    assert.equal(charge.total, charge.adhesive + charge.fitting + charge.lvt);
    for (const amount of [charge.total, charge.adhesive]) assert(quotes.includes('data-' + attr + '>£' + amount + '</span>'));
  }
  assert(quotes.includes('£' + (ex.initial.total - ex.revised.total) + ' less'));
  assert(read('ai-assistants/index.html').includes(ex.owner_assistant.example));
  assert(quotes.includes(ex.owner_assistant.example));
});

test('questions, answers and offer links are in the HTML without JavaScript', () => {
  for (const page of [cuts, quotes]) {
    const faq = schema(page)['@graph'].find(o => o['@type'] === 'FAQPage').mainEntity;
    const entries = [...page.matchAll(/<summary class="faq-question">(.*?)<\/summary><div class="faq-answer"><p>(.*?)<\/p>/g)];
    assert.equal(faq.length, entries.length);
    const plain = text => text.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&');
    for (const [i, [, q, a]] of entries.entries()) {
      assert.equal(plain(q), faq[i].name);
      assert.equal(plain(a), faq[i].acceptedAnswer.text);
    }
    assert(page.includes(catalogue.guide + 'offers.json'));
  }
});
