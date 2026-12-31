// Run with: node --test tests/match.test.mjs
// Loads the matcher straight out of index.html (between the matcher:start / matcher:end markers).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const src = html.slice(html.indexOf('/* matcher:start'), html.indexOf('/* matcher:end */'));
const {match, clean} = new Function(src + '\nreturn {match, clean};')();

const answers = ['Kenya', 'Botswana', 'Nigeria', 'Gambia', 'Zambia', 'Bern', 'New Zealand', 'Cyprus',
  'Netherlands / Holland', 'South Korea', 'Trinidad and Tobago / Trinidad',
  'Minnesota Timberwolves / Timberwolves', 'Knuckleball', 'Timothy Dalton', 'Pierce Brosnan',
  'Roger Moore', 'Toy Story 2', 'Finding Nemo'].map(s => {
  const [name, ...aliases] = s.split(' / ');
  return {name, tier: 1, aliases};
});
const prompt = {text: 'test', answers};
const got = guess => { const m = match(prompt, guess); return m ? m.answer.name : null; };

const shouldMatch = {
  'kenqa': 'Kenya', 'botxwxna': 'Botswana', 'xambia': 'Gambia', 'bernx': 'Bern',
  'new zealxxd': 'New Zealand', 'newzealanx': 'New Zealand', 'cyprsu': 'Cyprus',
  'nethxrlxnd': 'Netherlands', 'hollamd': 'Netherlands', 'southkoreq': 'South Korea',
  'trinidxd': 'Trinidad and Tobago', 'trinidad & tobagq': 'Trinidad and Tobago',
  'timbxrwxlvxs': 'Minnesota Timberwolves', 'knuckelball': 'Knuckleball',
  'timothy dalxxn': 'Timothy Dalton', 'pierce brxsnxn': 'Pierce Brosnan', 'findxxg nemo': 'Finding Nemo',
};
for (const [guess, want] of Object.entries(shouldMatch))
  test(`match: ${guess} → ${want}`, () => {
    assert.equal(got(guess), want);
    assert.equal(match(prompt, guess).exact, false, 'typo and alias matches must wait for confirmation');
  });

for (const guess of ['kneya', 'keny', 'botxwxnq', 'niegria', 'newzealxxd', 'zealanx', 'tobagq',
  'knxcklxbxll', 'timothy dxltxn', 'pierce bxosnxn', 'roger mooxx', 'toy story 9', 'finding nexo'])
  test(`reject: ${guess}`, () => assert.equal(got(guess), null));

test('exact main name scores immediately, whatever the case, accents or punctuation', () => {
  for (const g of ['Kenya', '  KENYA ', 'the netherlands', 'Trinidad & Tobago', 'toy-story 2', 'Kénya'])
    assert.equal(match(prompt, g)?.exact, true, g);
});
test('exact alias matches but waits for confirmation', () => {
  const m = match(prompt, 'Holland');
  assert.equal(m.answer.name, 'Netherlands'); assert.equal(m.exact, false);
});
test('clean-up', () => {
  assert.equal(clean("The King's  School, Macclesfield."), 'kings school macclesfield');
  assert.equal(clean('St. Mary-le-Bow & Co'), 'st mary le bow and co');
});
test('"typos": false accepts only exact spellings', () => {
  const p = {text: 'Name a word containing "age"', typos: false,
    answers: [{name: 'Pageant', tier: 1, aliases: ['Pageantry']}, {name: 'Message', tier: 1}]};
  assert.equal(match(p, 'pageant').exact, true);
  assert.equal(match(p, 'pageantry').answer.name, 'Pageant');
  assert.equal(match(p, 'pagent'), null);
  assert.equal(match(p, 'messages'), null);
  assert.equal(match({...p, typos: true}, 'messagee').answer.name, 'Message');
});
