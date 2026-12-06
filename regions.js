'use strict';
// Where an order ships from, decided by the destination country.
// Africa and Europe ship from Egypt. The Gulf and Asia ship from Saudi Arabia.
// Countries in neither group (the Americas, the Caribbean, Oceania) fall back to
// DEFAULT_ORIGIN and are listed in UNCLASSIFIED so the owner can rule on them.

const AFRICA = [
  'Algeria', 'Angola', 'Benin', 'Botswana', 'Burkina Faso', 'Burundi', 'Cabo Verde', 'Cameroon',
  'Central African Republic', 'Chad', 'Comoros', 'Congo (Republic)', 'Congo (DR)', "Cote d'Ivoire",
  'Djibouti', 'Egypt', 'Equatorial Guinea', 'Eritrea', 'Eswatini', 'Ethiopia', 'Gabon', 'Gambia',
  'Ghana', 'Guinea', 'Guinea-Bissau', 'Kenya', 'Lesotho', 'Liberia', 'Libya', 'Madagascar', 'Malawi',
  'Mali', 'Mauritania', 'Mauritius', 'Morocco', 'Mozambique', 'Namibia', 'Niger', 'Nigeria', 'Rwanda',
  'Sao Tome and Principe', 'Senegal', 'Seychelles', 'Sierra Leone', 'Somalia', 'South Africa',
  'South Sudan', 'Sudan', 'Tanzania', 'Togo', 'Tunisia', 'Uganda', 'Zambia', 'Zimbabwe',
];

const EUROPE = [
  'Albania', 'Andorra', 'Austria', 'Belarus', 'Belgium', 'Bosnia and Herzegovina', 'Bulgaria',
  'Croatia', 'Cyprus', 'Czechia', 'Denmark', 'Estonia', 'Finland', 'France', 'Germany', 'Greece',
  'Hungary', 'Iceland', 'Ireland', 'Italy', 'Kosovo', 'Latvia', 'Liechtenstein', 'Lithuania',
  'Luxembourg', 'Malta', 'Moldova', 'Monaco', 'Montenegro', 'Netherlands', 'North Macedonia',
  'Norway', 'Poland', 'Portugal', 'Romania', 'Russia', 'San Marino', 'Serbia', 'Slovakia', 'Slovenia',
  'Spain', 'Sweden', 'Switzerland', 'Turkey', 'Ukraine', 'United Kingdom', 'Vatican City',
];

const GULF = ['Bahrain', 'Kuwait', 'Oman', 'Qatar', 'Saudi Arabia', 'United Arab Emirates'];

const ASIA = [
  'Afghanistan', 'Armenia', 'Azerbaijan', 'Bangladesh', 'Bhutan', 'Brunei', 'Cambodia', 'China',
  'Georgia', 'India', 'Indonesia', 'Iran', 'Iraq', 'Israel', 'Japan', 'Jordan', 'Kazakhstan',
  'Kyrgyzstan', 'Laos', 'Lebanon', 'Malaysia', 'Maldives', 'Mongolia', 'Myanmar', 'Nepal',
  'North Korea', 'Pakistan', 'Palestine', 'Philippines', 'Singapore', 'South Korea', 'Sri Lanka',
  'Syria', 'Taiwan', 'Tajikistan', 'Thailand', 'Timor-Leste', 'Turkmenistan', 'Uzbekistan',
  'Vietnam', 'Yemen',
];

const REGION_OF = {};
for (const c of AFRICA) REGION_OF[c] = 'Africa';
for (const c of EUROPE) REGION_OF[c] = 'Europe';
for (const c of GULF) REGION_OF[c] = 'Gulf';
for (const c of ASIA) REGION_OF[c] = 'Asia';

const ORIGIN_OF_REGION = { Africa: 'Egypt', Europe: 'Egypt', Gulf: 'Saudi Arabia', Asia: 'Saudi Arabia' };
// Shipping add-ons in US dollars on top of the number's own price. ems: null means no express option there.
const REGION_PRICE = {
  Africa: { reg: 26, ems: 56, origin: 'Egypt' },
  Europe: { reg: 26, ems: 56, origin: 'Egypt' },
  Gulf: { reg: 30, ems: null, origin: 'Saudi Arabia' },
  Asia: { reg: 30, ems: 65, origin: 'Saudi Arabia' },
};
const DEFAULT_ORIGIN = 'Egypt';
// Destinations the origin postal service cannot reach, so we never take an order we cannot fulfil.
// Confirmed: Saudi Post does not serve Israel, Iran or Syria. Anything else the owner confirms as
// unserved is added here; the destination then simply falls out of the shipping list and keeps the digital tier.
const NOT_SERVED = {
  'Saudi Arabia': ['Israel', 'Iran', 'Syria'],
  Egypt: [],
};
const served = country => {
  const origin = ORIGIN_OF_REGION[REGION_OF[country]];
  if (!origin) return false;
  return !(NOT_SERVED[origin] || []).includes(country);
};

const regionOf = country => REGION_OF[country] || null;
const originOf = country => ORIGIN_OF_REGION[REGION_OF[country]] || DEFAULT_ORIGIN;

// country -> origin, for the browser to update the cards as the buyer changes country
const ORIGIN_BY_COUNTRY = {};
for (const c of Object.keys(REGION_OF)) ORIGIN_BY_COUNTRY[c] = originOf(c);

const expressOk = country => { const r = REGION_PRICE[REGION_OF[country]]; return !!(r && r.ems != null); };
// add-on for a package key; null when that package is not offered for the country
const addOf = (k, list, country) => {
  const r = REGION_PRICE[REGION_OF[country]];
  if (!r) return k === 'digital' ? 0 : null;
  if (k === 'digital') return 0;
  if (k === 'registered') return list >= 1000 ? 0 : r.reg;
  if (k === 'ems') return r.ems;
  return null;
};
module.exports = { AFRICA, EUROPE, GULF, ASIA, REGION_OF, ORIGIN_OF_REGION, REGION_PRICE, NOT_SERVED, DEFAULT_ORIGIN, regionOf, originOf, expressOk, addOf, served, ORIGIN_BY_COUNTRY };
