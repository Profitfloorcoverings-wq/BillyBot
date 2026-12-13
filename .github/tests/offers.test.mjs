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
  assert.equal(catalogue.offers.length, 5);
  assert.equal(new Set(catalogue.offers.map(o => o.id)).size, 5);
  assert.equal(entries.length, catalogue.offers.length);
  for (const o of catalogue.offers) {
    const entry = entries.find(e => e.name === o.name);
    assert.equal(entry.url, o.url);
    assert(guide.includes('id="' + new URL(entry['@id']).hash.slice(1) + '"'));
    assert(guide.replaceAll('&amp;','&').includes('href="' + (o.start ?? o.url).replace('https://billybot.ai/', '/') + '"'));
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
  // £99 is specifically the Companion seat. The four existing offers keep their prices.
  assert.equal(planner.price.amount, 35);
  assert.equal(office.price.amount, 149);
  assert(!/£99\b/.test(guide.replace(/<section class="option companion"[\s\S]*?<\/section>/,'')));
  assert(!/per.job|\/api\/internal|service_role/i.test(guide + JSON.stringify(catalogue)));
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

test('the same practice job works with no vendor and keeps the note in the page', () => {
  const offer = catalogue.offers.find(o => o.id === 'companion');
  const sample = json('companion-example');
  assert.equal(offer.practice_job, 'https://billybot.ai/companion/practice/');
  assert.equal(sample.practice_job, offer.practice_job);
  const folder = new URL(offer.practice_job).pathname;
  assert(read('companion/index.html').includes('href="' + folder + '"'));
  assert(read('llms.txt').includes(offer.practice_job));
  assert(read('sitemap.xml').includes('<loc>' + offer.practice_job + '</loc>'));
  const page = read(folder.slice(1) + 'index.html');
  const script = read(folder.slice(1) + 'practice.js');
  assert(page.includes(offer.open) && page.includes(offer.integrations.find(x=>x.setup.endsWith('?start=browser')).setup));
  assert.match(page, /<textarea id="note"[^>]*spellcheck="false" autocomplete="off"/);
  assert.match(page, /connect-src 'none'; form-action 'none'/);
  assert.doesNotMatch(page, /<form|<iframe|<script[^>]*https?:/);
  assert.doesNotMatch(script, /fetch\(|Storage|indexedDB|sendBeacon|innerHTML|postMessage|readText\(/);
  assert.match(script, /clipboard\.writeText\(brief\.textContent\)/);
  assert.match(script, /window\.addEventListener\('pagehide', reset\)/);
  for (const value of [sample.product.code, sample.product.installation, sample.area_m2 + ' m²',
    sample.initial.waste_percent + '%', sample.initial.whole_packs + ' packs', sample.revision.waste_percent + '%',
    sample.revision.whole_packs + ' packs', sample.product.coverage_m2_per_pack + ' m²']) assert(page.includes(value),value);
});

test('Grok Bot opens the visible example as a draft and offers a manual fallback', () => {
  const html=read('ai-assistants/index.html');
  const text=html.match(/<p id="grok-request">([^<]+)<\/p>/)[1];
  const link=new URL(html.match(/href="(grokbot:[^"]+)"/)[1]);
  assert.equal(link.protocol,'grokbot:');
  assert.equal(link.host,'app');
  assert.equal(link.pathname,'/v1/prompt');
  assert.deepEqual([...link.searchParams.entries()],[['text',text]]);
  assert(text.length<=1000 && text.includes('https://app.billybot.ai/api/mcp') && text.includes('only want flooring tools'));
  assert(html.includes('id="copy-grok"') && html.includes('Add a custom connector'));
  assert(read('companion/index.html').includes('href="/ai-assistants/#grok"'));
  const item = JSON.parse(read('flooring-tools/offers.json')).offers.find(x=>x.id==='companion');
  for(const url of Object.values(item.assistant_setup)) {
    assert(html.includes('id="'+new URL(url).hash.slice(1)+'"') && read('llms.txt').includes(url));
  }
});

test('the installable connector and public listing lead to the same flooring tools', () => {
  const server = JSON.parse(read('ai-assistants/server.json'));
  const plugin = JSON.parse(read('ai-assistants/plugin/.cursor-plugin/plugin.json'));
  const config = JSON.parse(read('ai-assistants/plugin/'+plugin.mcpServers));
  const help = read('ai-assistants/plugin/README.md');
  assert.equal(plugin.version,server.version);
  assert.equal(plugin.homepage,server.websiteUrl);
  assert.equal(config.mcpServers.BillyBot.url,server.remotes[0].url);
  assert(help.includes('**Use flooring tools**') && help.includes('https://billybot.ai/companion/'));
  assert.doesNotMatch(help,/Drawing access is required|Talk to Billy|Read your work diary/);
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

test('a human and a tool can find the same seat, signup, app picker and Stripe handoff', () => {
  const offer = catalogue.offers.find(o => o.id === 'companion');
  const page = read('companion/index.html').replaceAll('&amp;','&');
  const app = schema(page)['@graph'].find(o => o['@type'] === 'SoftwareApplication');
  assert.equal(app.offers.priceSpecification.price,99);
  assert.equal(app.offers.priceSpecification.valueAddedTaxIncluded,false);
  assert.equal(offer.price.amount,99);
  assert.equal(offer.price.period,'month');
  assert.equal(offer.price.unit,'named seat');
  assert.equal(offer.price.trial_days,14);
  assert.equal(offer.price.card_required_for_trial,false);
  assert(offer.cancel.includes('Manage or cancel in Stripe') && page.includes(offer.cancel));
  assert.deepEqual(offer.mcp.scopes,['flooring:tools']);
  assert.equal(offer.mcp.url, JSON.parse(read('ai-assistants/server.json')).remotes[0].url);
  assert.equal(new URL(offer.start).searchParams.get('plan'),'companion');
  assert.equal(new URL(offer.start).searchParams.get('next'),'/chat/companion');
  for (const html of [page,guide,read('ai-assistants/index.html')]) {
    assert(html.replaceAll('&amp;','&').includes(offer.start));
    assert(!/data-app-signup[^>]*>[^<]*Companion/.test(html));
  }
  assert.equal(app.url,offer.url);
  assert(read('masterpiece-alternative/index.html').includes('href="/companion/#apps"'));
  const desktop = offer.integrations.find(x => x.setup.endsWith('?start=desktop'));
  for (const software of ['MasterPiece','Carman','eGizmo']) {
    assert(page.includes(software) && desktop.software.includes(software) && read('llms.txt').includes(software));
  }
  assert.match(desktop.actions,/No native database connection/);
  for (const url of [offer.start,offer.open,offer.billing,offer.worked_example,offer.example_chat,...offer.integrations.map(x=>x.setup)])
    assert(page.includes(url),url);
  for (const url of [offer.start,offer.url,offer.setup,offer.billing,offer.mcp.url]) assert(read('llms.txt').includes(url),url);
  assert(read('sitemap.xml').includes('<loc>' + offer.url + '</loc>'));
  assert(read('index.html').includes('href="/companion/"'));
  assert.equal(read('ai-assistants/server.json').includes('1.6.0'),true);
  const server = JSON.parse(read('ai-assistants/server.json'));
  assert(server.description.length <= 100);
  assert.match(server.description, /Billy Companion.*flooring.*BillyBot office/);
  const faq = schema(page)['@graph'].find(o=>o['@type']==='FAQPage');
  for (const question of faq.mainEntity) {
    assert(page.includes('<summary>'+question.name+'</summary>'));
    assert(page.includes('<p>'+question.acceptedAnswer.text+'</p>'));
  }
});

test('both worked revisions use the verified variant and round up once', () => {
  const sample = json('companion-example'), html = read('companion/index.html');
  assert(html.includes(sample.product.source));
  assert.equal(sample.product.installation,'gluedown');
  assert.equal(sample.product.market,'UK');
  assert.equal(sample.product.code,'KP99');
  assert.equal(sample.try,'https://app.billybot.ai/chat/companion?start=packs');
  assert.equal(sample.revision.try,'https://app.billybot.ai/chat/companion?start=packs10');
  assert(html.includes('class="more original-link" href="' + sample.try + '"'));
  assert(html.includes('class="more revised-link" href="' + sample.revision.try + '"'));
  assert(html.includes('.example:has(#w10:checked) .original-link{display:none}'));
  assert(html.includes('.example:has(#w10:checked) .revised-link{display:inline-block}'));
  for (const stage of [sample.initial,sample.revision]) {
    assert.equal(+(sample.area_m2*(1+stage.waste_percent/100)).toFixed(3),stage.required_m2);
    assert.equal(Math.ceil(stage.required_m2/sample.product.coverage_m2_per_pack),stage.whole_packs);
    assert.equal(+(stage.whole_packs*sample.product.coverage_m2_per_pack).toFixed(3),stage.ordered_m2);
    assert(html.includes(stage.required_m2+' m² needed'));
    assert(html.includes('<strong>'+stage.whole_packs+'</strong>'));
  }
});
