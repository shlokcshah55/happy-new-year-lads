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

// ---- lenient matching, on the real schools question ----
const data = JSON.parse(readFileSync(new URL('../questions.json', import.meta.url), 'utf8'));
const schools = data.prompts.find(p => p.lenient);
const school = g => { const m = match(schools, g); return !m ? null : m.ambiguous ? 'AMBIGUOUS' : m.answer.name; };

test('only the schools question is lenient', () => {
  assert.deepEqual(data.prompts.map(p => !!p.lenient), [false, false, false, true, false]);
});
const lenientCases = {
  'cryodon': 'Trinity Croydon', 'croydon': 'Trinity Croydon', 'macclesfield': "King's Macclesfield",
  'worksop': 'Worksop College', 'wawrick': 'Warwick', 'solihul': 'Solihull', 'bromsgove': 'Bromsgrove',
  'pocklinton': 'Pocklington', 'trent school': 'Trent College', 'warwick college': 'Warwick',
  'birmingham': "King Edward's Birmingham", 'york': "St Peter's York", 'henry': 'Bablake and King Henry VIII',
  'vesey': "Bishop Vesey's", 'colchestre': 'RGS Colchester', 'loughborough grammer': 'Loughborough Grammar',
  'loughborough high school': 'Loughborough High', 'abbotsholm': 'Abbotsholme', 'eastborne': 'Eastbourne College',
  'ons': 'Old Nottinghamians XI', 'nccc': 'NCCC U15', 'stratford': 'King Edward VI Stratford',
  // words that fit more than one school
  'king': 'AMBIGUOUS', 'kings': 'AMBIGUOUS', 'loughborough': 'AMBIGUOUS', 'marys': 'AMBIGUOUS',
  'notts': 'AMBIGUOUS', 'edwards': 'AMBIGUOUS',
  // nothing to go on
  'school': null, 'college': null, 'st': null, 'kes': null, 'eton': null, 'zzzz': null,
};
for (const [guess, want] of Object.entries(lenientCases))
  test(`lenient: ${guess} → ${want}`, () => assert.equal(school(guess), want));

test('lenient: exact names score instantly, everything else waits for confirmation', () => {
  for (const a of schools.answers) assert.equal(match(schools, a.name).exact, true, a.name);
  assert.equal(match(schools, 'croydon').exact, false);
  for (const a of schools.answers) for (const v of a.aliases || []) assert.equal(school(v), a.name, v);
});
test('strict questions are unchanged by the lenient rules', () => {
  assert.equal(got('cyprsu'), 'Cyprus');        // only via the trailing-s rule
  assert.equal(got('kneya'), null);             // a swap still costs 2
  assert.equal(got('zealand'), null);           // one word of a longer name is not enough
  assert.equal(got('nemo'), null);
});
