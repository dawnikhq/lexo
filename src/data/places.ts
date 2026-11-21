import type { PlaceCategory, ExperienceTag, Confidence, Place } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Lexo's hand-checked world guide: real places, real stories, honest caveats.
//
// Confidence model (this is a product principle, not a footnote):
//   · Historical / geological facts here are well documented → 'verified'.
//   · Opening hours, prices, access rules CHANGE constantly →
//     'estimated'. Lexo never states those as certain; it tells you to
//     double-check instead of manufacturing confidence.
//   · Coordinates are approximate (± a few hundred metres).
// ─────────────────────────────────────────────────────────────────────────────

export interface Area {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

/** Quick anchors — anywhere on Earth. Not curated places; just starting points. */
export const AREAS: Area[] = [
  { id: 'london-gb', label: 'London, UK', lat: 51.5072, lng: -0.1276 },
  { id: 'new-york-us', label: 'New York, USA', lat: 40.7128, lng: -74.006 },
  { id: 'paris-fr', label: 'Paris, France', lat: 48.8566, lng: 2.3522 },
  { id: 'tokyo-jp', label: 'Tokyo, Japan', lat: 35.6762, lng: 139.6503 },
  { id: 'toronto-ca', label: 'Toronto, Canada', lat: 43.6532, lng: -79.3832 },
  { id: 'singapore-sg', label: 'Singapore', lat: 1.3521, lng: 103.8198 },
  { id: 'cape-town-za', label: 'Cape Town, South Africa', lat: -33.9249, lng: 18.4241 },
  { id: 'sydney-au', label: 'Sydney, Australia', lat: -33.8688, lng: 151.2093 },
  { id: 'sao-paulo-br', label: 'São Paulo, Brazil', lat: -23.5505, lng: -46.6333 },
];

export const CATEGORY_META: Record<PlaceCategory, { label: string; icon: string }> = {
  nature: { label: 'Nature', icon: '🌿' },
  beaches: { label: 'Beaches', icon: '🏖️' },
  culture: { label: 'Culture', icon: '🎭' },
  history: { label: 'History', icon: '🏛️' },
  scenic: { label: 'Scenic', icon: '🌄' },
  recreation: { label: 'Recreation', icon: '🌳' },
};

export const EXPERIENCE_META: Record<ExperienceTag, { label: string; icon: string }> = {
  peaceful: { label: 'Somewhere peaceful', icon: '🕊️' },
  learn: { label: 'Something to learn', icon: '📖' },
  scenic: { label: 'Beautiful views', icon: '🌅' },
  photo: { label: 'Worth photographing', icon: '📷' },
  family: { label: 'With family', icon: '👨‍👧' },
  friends: { label: 'With friends', icon: '👯' },
  adventure: { label: 'A little adventure', icon: '🧭' },
  different: { label: 'Something different', icon: '✨' },
};

const ESTIMATED: Confidence = 'estimated';
const VERIFIED: Confidence = 'verified';

export const PLACES: Place[] = [
  {
    id: 'machu-picchu',
    name: 'Machu Picchu',
    area: 'Machu Picchu, Peru',
    lat: -13.1631,
    lng: -72.545,
    categories: ['history', 'scenic'],
    experiences: ['learn', 'photo', 'adventure', 'different'],
    shortIntro:
      "High in the Andes lies the Inca citadel that time forgot — stone terraces, cloud forest and one of the great views on Earth.",
    why: 'Machu Picchu was built in the mid-15th century at the height of the Inca Empire, likely as an estate for the emperor Pachacuti. Abandoned amid the Spanish conquest and largely hidden by cloud forest, it was brought to wider attention in 1911 by American explorer Hiram Bingham. Its precisely fitted stonework was assembled without mortar.',
    story:
      "Here's a thing most people don't realize: Machu Picchu was never 'lost' — local communities always knew it was there. The Inca built it around the 1450s, roughly 2,430 metres up, with stone blocks fitted so precisely you can't slide a blade between them. It was abandoned within about a century of completion, left to the cloud forest, and Hiram Bingham's 1911 expedition is what put it on the world map. The terraces, the Intihuatana stone and Huayna Picchu looming overhead — bring water, start early, and book your entry slot in advance.",
    whatYouMightFind: [
      'Terraced stone plazas and temples without mortar',
      'The Intihuatana ritual stone',
      'Sweeping views over the Urubamba valley',
      'Huayna Picchu, the peak looming over the citadel',
      'Cloud forest and orchids at the site edge',
    ],
    bestFor: ['A once-in-a-lifetime day', 'History with altitude', 'Photographers at sunrise'],
    suggestedDuration: 'A full day',
    hours: 'Timed entry slots from early morning to mid-afternoon; advance booking is essentially mandatory',
    hoursConfidence: ESTIMATED,
    accessibility: 'Steep stone steps and uneven surfaces throughout; not wheelchair-accessible; altitude acclimatisation recommended',
    safety: 'Book only official tickets and transport; weather changes fast at altitude; stay on designated paths',
    goodToKnow: 'Tickets cap daily visitors and sell out — arrange trains and entry weeks ahead, and never buy "guaranteed entry" from street sellers.',
    historicalConfidence: VERIFIED,
    image: '/places/global/machu-picchu.jpg',
    imageAlt: 'Aerial view of the stone terraces of Machu Picchu beneath the Andes peaks',
    imageCredit: 'pexels.com',
    adventure: true,
  },
  {
    id: 'petra',
    name: 'Petra — Al-Khazneh',
    area: 'Petra, Jordan',
    lat: 30.3285,
    lng: 35.4444,
    categories: ['history', 'scenic'],
    experiences: ['learn', 'photo', 'adventure', 'different'],
    shortIntro:
      "A whole city carved into rose-red sandstone — walk the Siq and the Treasury appears like a stage set.",
    why: 'Petra was the capital of the Nabataean kingdom, flourishing as a trade hub between Arabia and the Mediterranean from roughly the 4th century BCE to the 2nd century CE. Its rock-cut architecture — the Treasury is believed to be the early 1st century CE tomb of a Nabataean king — ranks among the world’s great carved cities, and it was brought to European attention in 1812 by Swiss explorer Johann Ludwig Burckhardt.',
    story:
      "The first time most people see Petra, it's at the end of the Siq — a narrow canyon two kilometres long — when the walls suddenly part and the Treasury is just... there. The Nabataeans were water engineers and traders who carved an entire city into the sandstone a couple of thousand years ago, and it thrived as a caravan crossroads until changing trade routes moved the world elsewhere. It wasn't rediscovered so much as reintroduced — a Swiss traveller reached it in 1812 disguised as a Bedouin. Wear walking shoes; the full site is huge.",
    whatYouMightFind: [
      'The Siq, a 1.2 km narrow canyon entrance',
      'Al-Khazneh (The Treasury), the façade at the canyon’s end',
      'The Street of Facades and the Royal Tombs',
      'The High Place of Sacrifice, a clifftop ritual site',
      'Bedouin craft and tea stalls near the Treasury',
    ],
    bestFor: ['History half-buried in rock', 'Golden-hour photography', 'A full adventurous day'],
    suggestedDuration: 'A full day, ideally two',
    hours: 'Typically daylight hours; gates open early and close late afternoon — verify locally',
    hoursConfidence: ESTIMATED,
    accessibility: 'Long walks on sand, gravel and rock; the Siq is fairly flat but the wider site involves serious climbing',
    safety: 'Carry water; the desert heat is no joke; respect roped-off carvings and stay behind barriers',
    goodToKnow: 'Entry is via a single-day or multi-day visitor pass; the Treasury is busiest early morning and late afternoon; candles-by-night events run seasonally.',
    historicalConfidence: VERIFIED,
    image: '/places/global/petra.jpg',
    imageAlt: 'The Treasury facade carved into rose sandstone at Petra, Jordan',
    imageCredit: 'pexels.com',
  },
  {
    id: 'mont-saint-michel',
    name: 'Mont Saint-Michel',
    area: 'Mont Saint-Michel, France',
    lat: 48.6361,
    lng: -1.5115,
    categories: ['history', 'scenic'],
    experiences: ['learn', 'photo', 'family', 'scenic'],
    shortIntro:
      "A medieval island abbey riding the fastest tides in Europe — now you see it, now you don't.",
    why: 'Mont Saint-Michel is a tidal island off the Normandy coast crowned by a Benedictine abbey founded in the early 8th century. For over a thousand years pilgrims crossed the bay at low tide to reach the abbey, adding ramparts and village as the site grew. The tides here swing roughly 14 metres — among the largest in Europe — and the surrounding bay is a UNESCO World Heritage landscape.',
    story:
      "The tide around Mont Saint-Michel is not subtle. Water can rush across the bay at walking pace, cutting the island off in hours — which is exactly why medieval pilgrims timed their crossing to the tide tables and no one, ever, crossed casually. The abbey on top was founded around 708, and the village grew at its feet into a fortified staircase of stone lanes. Park on the mainland, walk or take the shuttle, and bring a tide table: the view of water racing in beneath the abbey is the show.",
    whatYouMightFind: [
      'The abbey and cloister at the summit',
      'La Merveille, the 13th-century Gothic hall',
      'Rampart walks with bay views',
      'The tidal bay — walkable at low tide with a guide',
      'The village lanes and traditional crêperies',
    ],
    bestFor: ['A storybook afternoon', 'Tide-chasing drama', 'Families with big imaginations'],
    suggestedDuration: 'A half to full day',
    hours: 'The island is open daily; abbey hours vary by month — check ahead',
    hoursConfidence: ESTIMATED,
    accessibility: 'Steep, narrow cobbled lanes; the abbey involves many steps and is not wheelchair-accessible',
    safety: 'Never walk the bay without an official guide or tide chart — the incoming tide is genuinely dangerous',
    goodToKnow: 'Cars are not allowed on the island; use the mainland car parks and shuttle/walk. Visitor numbers peak in summer — mornings and evenings are calmer.',
    historicalConfidence: VERIFIED,
    image: '/places/global/mont-saint-michel.jpg',
    imageAlt: 'Aerial view of Mont Saint-Michel surrounded by the tidal bay',
    imageCredit: 'pexels.com',
  },
  {
    id: 'grand-canyon',
    name: 'Grand Canyon — South Rim',
    area: 'Arizona, USA',
    lat: 36.0544,
    lng: -112.1401,
    categories: ['nature', 'scenic'],
    experiences: ['photo', 'scenic', 'family'],
    shortIntro:
      "Two billion years of geology written across two kilometres of empty space.",
    why: 'The Colorado River carved the Grand Canyon over roughly five to six million years, exposing rock layers that record close to two billion years of Earth history. The canyon stretches for about 446 km and in places plunges more than 1.8 km deep. The South Rim is open year-round; the North Rim is seasonal.',
    story:
      "Stand at the South Rim at sunrise and the first thing you notice is the noise — or the absence of it. Layers of red, orange and rust march away in every direction, each band a different chapter: seas that came and went, rivers that shifted, mountains that rose. The Colorado River, which did all the carving, is mostly hidden below the rim. Walk the rim trail, watch the light change, and don't trust anyone who says they saw it all in an hour.",
    whatYouMightFind: [
      'Rim overlooks: Mather Point, Mather Point area, Yavapai Geology Museum',
      'The Rim Trail, an accessible paved walk',
      'Bright Angel Trail for the ambitious',
      'El Tovar Hotel, the 1905 iconic lodge',
      'Sunrise, sunset and the famous shadow work',
    ],
    bestFor: ['First-time jaw-drops', 'Geology written large', 'Family road trips'],
    suggestedDuration: 'One to two full days',
    hours: 'South Rim open 24/7 year-round; visitor centre hours vary — check ahead',
    hoursConfidence: ESTIMATED,
    accessibility: 'South Rim is the accessible side: paved rim walks, shuttle buses, accessible overlooks; inner-canyon trails are strenuous',
    safety: 'Stay behind railings; carry water — the rim altitude fools visitors; summer heat below the rim is severe',
    goodToKnow: 'Entrance passes cover 7 consecutive days; Bright Angel and Kaibab bridges are the two ways people underestimate the hike — turnaround time is half the way down.',
    historicalConfidence: VERIFIED,
    image: '/places/global/grand-canyon.jpg',
    imageAlt: 'Layered red cliffs of the Grand Canyon at sunrise',
    imageCredit: 'pexels.com',
  },
  {
    id: 'uluru',
    name: 'Uluru (Kata Tjuta)',
    area: 'Northern Territory, Australia',
    lat: -25.3444,
    lng: 131.0369,
    categories: ['nature', 'history'],
    experiences: ['peaceful', 'learn', 'photo', 'different'],
    shortIntro:
      "A single sandstone monolith glowing amber at dusk — sacred to the Anangu, humbling to everyone.",
    why: 'Uluru is a massive arkosic sandstone monolith rising about 348 metres above the surrounding plain, with most of its mass still underground. It is sacred to the Anangu, the Traditional Owners, and its climb was permanently closed in October 2019 out of respect for Anangu culture and safety. Nearby Kata Tjuta (the Olgas) is a cluster of domed rock formations.',
    story:
      "Everything about Uluru is out of proportion — the size, the silence, the way the rock changes colour through the day. The Anangu have cared for this place for tens of thousands of years, and every curve of it carries a story. Climbing the rock was closed in 2019, which was the right call: you can feel what this place means by walking the base track instead. Go at dawn or dusk for the light, and Kata Tjuta is worth the same sunrise.",
    whatYouMightFind: [
      'Walpa Gorge and Valley of the Winds at Kata Tjuta',
      'The 10.6 km Mala base walk around Uluru',
      'Cultural centre with Anangu art and stories',
      'Waterholes like Mutijulu near the base',
      'The legendary sunrise and sunset palette',
    ],
    bestFor: ['Sacred-site quiet', 'Sunrise and sunset', 'Landscape photography'],
    suggestedDuration: 'Two full days (Uluru + Kata Tjuta)',
    hours: 'Open access to the park; cultural centre and tour hours vary — check ahead',
    hoursConfidence: ESTIMATED,
    accessibility: 'Base walks are gravel; the Cultural Centre and some viewpoints are accessible; desert conditions are harsh',
    safety: 'Carry water at all times; extreme heat and flies; no climbing (it is closed); respect Anangu sites and photo restrictions',
    goodToKnow: 'Stay in Yulara, the resort town; book sunrise/sunset viewings and cultural tours ahead; the park asks visitors not to climb — and you shouldn’t anyway.',
    historicalConfidence: VERIFIED,
    image: '/places/global/uluru.jpg',
    imageAlt: 'Uluru glowing red in the outback light at sunset',
    imageCredit: 'pexels.com',
    gem: true,
  },
  {
    id: 'cappadocia',
    name: 'Cappadocia — Göreme',
    area: 'Göreme, Türkiye',
    lat: 38.6431,
    lng: 34.8286,
    categories: ['scenic', 'history'],
    experiences: ['photo', 'scenic', 'learn', 'adventure'],
    shortIntro:
      "Fairy chimneys, cave cities and balloon-filled dawns in a volcanic dreamscape.",
    why: 'Cappadocia’s soft volcanic tuff, eroded over millions of years, formed the iconic “fairy chimney” pillars. From around the 4th century, early Christian communities carved churches, monasteries and homes directly into the rock — Göreme Open Air Museum preserves frescoed cave churches from that era. Hot-air ballooning at sunrise is today the region’s signature experience.',
    story:
      "You wake up before dawn because the whole valley smells like coffee and possibility, and then the balloons go up — a hundred of them — and the 'fairy chimneys' below look like something out of a fable. People have lived in these caves for millennia: Hittites, Romans, early Christians who painted entire churches into the rock. Walk Göreme, see the frescoes, watch the balloons from the ridge. And yes, the balloon ride is worth it.",
    whatYouMightFind: [
      'Göreme Open Air Museum and its frescoed cave churches',
      'Fairy chimney formations at Pasabag and Devrent',
      'Underground cities at Derinkuyu or Kaymakli',
      'Sunrise hot-air balloon launches over the valleys',
      'Cave hotels — many guesthouses are literally caves',
    ],
    bestFor: ['Sunrise over something unreal', 'Cave-dwelling history', 'Hot-air balloon mornings'],
    suggestedDuration: 'Two to three days',
    hours: 'Sites generally daylight hours; Göreme Museum hours vary by season — check ahead',
    hoursConfidence: ESTIMATED,
    accessibility: 'Rocky, uneven terrain throughout; some museum viewpoints have steps; ballooning requires self-sufficiency in the basket',
    safety: 'Balloons fly only in calm weather; book with licensed operators; watch for loose rock on trails',
    goodToKnow: 'Balloon rides sell out and depend on wind — book for your first morning and keep a backup day; tickets include pickup from your hotel in Göreme or nearby.',
    historicalConfidence: VERIFIED,
    image: '/places/global/cappadocia.jpg',
    imageAlt: 'Fairy chimney rock formations of Göreme in Cappadocia',
    imageCredit: 'pexels.com',
    adventure: true,
  },
  {
    id: 'geirangerfjord',
    name: 'Geirangerfjord',
    area: 'Geiranger, Norway',
    lat: 62.0998,
    lng: 7.2057,
    categories: ['nature', 'scenic'],
    experiences: ['photo', 'peaceful', 'scenic'],
    shortIntro:
      "Fifteen kilometres of steel-blue fjord flanked by waterfalls and near-vertical green walls.",
    why: 'Geirangerfjord is a UNESCO World Heritage fjord in western Norway, celebrated for its steep mountainsides and famous waterfalls, including the Seven Sisters and the Suitor. It stretches roughly 15 km and is reached by road, ferry or cruise; its sheer walls rise well over a kilometre above the water.',
    story:
      "Drive the eagle road down into Geiranger and the fjord opens up below you like a postcard that someone cranked too hard — impossibly blue water, stripes of white waterfall, cliffs so sheer nothing grows on them except grass. The Seven Sisters falls pour off the northern side. The fjord is best by water, so take the ferry or kayak if you can; by road, stop at Ørnesvingen for the classic view. It rains here more than Norway averages — green is guaranteed.",
    whatYouMightFind: [
      'Ørnesvingen (Eagle Road) viewpoint over the fjord',
      'Seven Sisters and Suitor waterfalls',
      'Desetred (Ghost) farms abandoned on the cliffsides',
      'Ferry crossings and kayak tours on the water',
      'Geiranger village and the fjord’s cruise anchorage',
    ],
    bestFor: ['The fjord road trip of a lifetime', 'Waterfall chasing', 'Slow kayaking'],
    suggestedDuration: 'A full day, ideally a cruise or kayak',
    hours: 'Always accessible by road and ferry; cruise and tour schedules are seasonal — check ahead',
    hoursConfidence: ESTIMATED,
    accessibility: 'Viewpoints accessible by car; ferries accommodate wheelchairs; kayaking requires reasonable fitness',
    safety: 'Weather changes fast; waterfalls and edges are slippery; cruise congestion peaks in summer',
    goodToKnow: 'The Golden Route between Geiranger and Trollstigen is a summer-only mountain road; plan fuel and food — services thin out quickly.',
    historicalConfidence: VERIFIED,
    image: '/places/global/geirangerfjord.jpg',
    imageAlt: 'Aerial view of Geirangerfjord with waterfalls and green mountains',
    imageCredit: 'pexels.com',
    gem: true,
  },
  {
    id: 'angkor-wat',
    name: 'Angkor Wat',
    area: 'Siem Reap, Cambodia',
    lat: 13.4125,
    lng: 103.867,
    categories: ['history', 'culture'],
    experiences: ['learn', 'photo', 'different'],
    shortIntro:
      "The largest religious monument ever built — five towers rising out of the jungle at dawn.",
    why: 'Angkor Wat was built in the early 12th century under the Khmer king Suryavarman II as a state temple dedicated to the Hindu god Vishnu, later becoming a Buddhist temple. It is widely regarded as the largest religious monument in the world, with a mile-long enclosure wall and a central quincunx of towers designed in harmony with the cosmos.',
    story:
      "Sunrise at Angkor Wat is one of those mornings you plan a trip around — crowds and all. Built in the early 1100s by Suryavarman II, it was a Hindu temple that later became Buddhist, and it went from being the center of the Khmer capital to being swallowed by jungle for centuries. The bas-reliefs along the outer galleries run nearly 800 metres — churns of myth, battles and heaven. Stay for at least a half day; the 'small circuit' and 'big circuit' temple combos are how most visitors see it.",
    whatYouMightFind: [
      'Sunrise reflections from the long reflecting pools',
      'Bas-relief galleries of myths and battles',
      'The central sanctuary, aligned on a west-facing axis',
      'Ta Prohm — the jungle temple with tree roots ( nearby)',
      'Small and Big Circuit temple combos (Bayon, Banteay Srei)',
    ],
    bestFor: ['Dawn photography', 'A full archaeological day', 'Cambodian history immersed'],
    suggestedDuration: 'A full day',
    hours: 'Typically 5:00–17:30; sunrise entry from ~5:00 — verify ahead',
    hoursConfidence: ESTIMATED,
    accessibility: 'Flat but extensive walking on stone; the central sanctuary involves steps; tuk-tuk circuits are the easy way around',
    safety: 'Stay hydrated; beware unofficial guides and overpriced tuk-tuk touts; respect monk areas and dress codes',
    goodToKnow: 'Passes are 1-, 3- or 7-day; buy official tickets from Angkor Enterprise only; sunrise is the busiest time — arrive before 5am for a pool spot.',
    historicalConfidence: VERIFIED,
    image: '/places/global/angkor-wat.jpg',
    imageAlt: 'Angkor Wat temple towers under a dramatic sky',
    imageCredit: 'pexels.com',
    adventure: true,
  },
  {
    id: 'fushimi-inari',
    name: 'Fushimi Inari Taisha',
    area: 'Kyoto, Japan',
    lat: 34.9671,
    lng: 135.7727,
    categories: ['culture', 'history'],
    experiences: ['learn', 'photo', 'different', 'adventure'],
    shortIntro:
      "Ten thousand vermilion torii gates winding four kilometres up a forested mountain.",
    why: 'Fushimi Inari Taisha is Kyoto’s head shrine dedicated to Inari, the kami of rice and agriculture. It is famed for its seemingly endless tunnels of vermilion torii gates, each donated by a business or individual seeking prosperity. The shrine’s origins are traditionally dated to 711 CE, and its mountain trails are open at all hours.',
    story:
      "The torii gates at Fushimi Inari start dense near the base — shoulder to shoulder, vermilion on vermilion — and then thin out as the path climbs Mount Inari, until you’re walking alone through cedar shade with the city disappearing below. Every gate was donated by a business praying for success. It’s open 24/7 and free, which makes a sunset or dawn walk up the mountain all the more memorable. The full loop is 4 km; most visitors don't make the summit, and that's okay.",
    whatYouMightFind: [
      'Thousands of vermilion torii donated by businesses',
      'The main shrine and bowing area near the entrance',
      'The Okusha Hohaisho at the summit (4 km up)',
      'Fox statues — Inari’s messengers — everywhere',
      'Tea houses along the mountain trail at intervals',
    ],
    bestFor: ['A free, unforgettable walk at dawn', 'Vermilion photography', 'A peaceful uphill detour'],
    suggestedDuration: '2–4 hours',
    hours: 'Open 24/7; early morning and evening are quietest',
    hoursConfidence: VERIFIED,
    accessibility: 'Initial section is flat; the mountain trail has steps and uneven stone; not wheelchair-accessible beyond the base',
    safety: 'Trails are safe but exposed to heat; keep left on narrow paths; watch footing near drop-offs',
    goodToKnow: 'The full summit loop takes 2–3 hours; the upper trails are nearly always empty even when the base is crowded.',
    historicalConfidence: VERIFIED,
    image: '/places/global/fushimi-inari.jpg',
    imageAlt: 'Red torii gates at Fushimi Inari Shrine in Kyoto',
    imageCredit: 'pexels.com',
    gem: true,
  },
  {
    id: 'moraine-lake',
    name: 'Moraine Lake — Banff',
    area: 'Banff, Canada',
    lat: 51.3216,
    lng: -116.186,
    categories: ['nature', 'scenic'],
    experiences: ['photo', 'peaceful', 'scenic', 'family'],
    shortIntro:
      "A glacial lake so impossibly turquoise it looks filtered in real life.",
    why: 'Moraine Lake sits in Banff National Park, Canada’s first national park (established 1885) and a UNESCO World Heritage site. Glacially fed, its vivid turquoise colour comes from “rock flour” — finely ground rock suspended in the water. The lake is ringed by the Valley of the Ten Peaks and the access road is seasonal (typically June–October), often via shuttle or reservation only.',
    story:
      "There is no filter that does justice to this colour. Moraine Lake gets its impossible turquoise from rock flour ground off the glaciers, and the Ten Peaks behind it — that's the classic Banff postcard. The catch: the road is seasonal and access is now heavily rationed (shuttle or reservation in peak season), so plan ahead. Go at sunrise for the quiet; by midday the convoys arrive. Bring layers; it's alpine, and the weather cannot be argued with.",
    whatYouMightFind: [
      'The Valley of the Ten Peaks view from the rockpile',
      'Canoeing on the lake (rentals typically June–Oct)',
      'Consolation Lakes and Larch Valley trailheads from the car park',
      'Interpretive hiking routes with ranger talks in peak season',
      'The classic sunrise crowd at the rockpile',
    ],
    bestFor: ['The postcard Banff morning', 'Canoeing on impossible turquoise', 'Photographers with alarm clocks'],
    suggestedDuration: 'Half to full day',
    hours: 'Road access seasonal (typically June–Oct); canoe and tour hours vary — check ahead',
    hoursConfidence: ESTIMATED,
    accessibility: 'Rockpile area is gravel/crushed stone; viewpoints are accessible; hiking trails vary',
    safety: 'Altitude and cold are real; wildlife (bears) — carry spray and stay in groups; road reservations essential',
    goodToKnow: 'Personal vehicles are often not permitted at the lake in peak season — book Parks Canada shuttles or commercial shuttles from Lake Louise well ahead.',
    historicalConfidence: VERIFIED,
    image: '/places/global/banff-moraine-lake.jpg',
    imageAlt: 'Moraine Lake in Banff National Park with snow-covered peaks',
    imageCredit: 'pexels.com',
  },
];

export const PLACE_MAP: Record<string, Place> = Object.fromEntries(
  PLACES.map((p) => [p.id, p]),
);
