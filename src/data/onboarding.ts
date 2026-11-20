// Onboarding question bank — Blueprint "GETTING TO KNOW THE PERSON", Parts A–I.
// Every answer feeds the discovery profile; all of it can be skipped or changed later.

export interface Option {
  id: string;
  label: string;
  icon?: string;
}

export const PART_META = {
  attention: {
    kicker: 'Question 1 of 5 — What catches your attention?',
    title: "When you're somewhere new, what are you most likely to notice?",
    sub: 'Select everything that portrays you.',
    multi: true,
    cta: 'That’s me',
  },
  experiencesWanted: {
    kicker: 'Question 2 of 5 — What would you actually enjoy?',
    title: 'Imagine a completely free afternoon and nowhere in particular. What sounds most appealing?',
    sub: 'Pick as many as you like.',
    multi: true,
    cta: 'Let’s keep going',
  },
  placeTypes: {
    kicker: 'Question 3 of 5 — What kind of places attract you?',
    title: 'Where would you naturally gravitate towards?',
    sub: 'Forests to city streets — all valid.',
    multi: true,
    cta: 'These look lovely',
  },
  values: {
    kicker: 'Archived — merged into question 4',
    title: "When you discover somewhere worth visiting, what usually makes it worth it?",
    sub: 'This one helps me understand the why, not just the what.',
    multi: true,
    cta: 'That makes sense',
  },
  adventurousness: {
    kicker: 'Part E — How adventurous are you?',
    title: "Let's see how much of an explorer we're dealing with. How do you feel about discovering somewhere you haven't been before?",
    sub: 'Choose the closest one.',
    multi: false,
    cta: 'Continue',
  },
  distancePref: {
    kicker: 'Part F — How far would you go?',
    title: "A lovely discovery doesn't always have to be miles away. How far would you normally be comfortable travelling?",
    sub: 'Choose the closest one.',
    multi: false,
    cta: 'Continue',
  },
  company: {
    kicker: 'Part G — Who do you usually explore with?',
    title: 'Are you usually out on your own, or do you have company?',
    sub: 'Pick everything that applies.',
    multi: true,
    cta: 'Almost done',
  },
  needs: {
    kicker: 'Part H — The little things that matter',
    title: 'A few more things that can make a difference.',
    sub: 'Anything I should always consider when suggesting places?',
    multi: true,
    cta: 'Continue',
  },
} as const;

export type PartKey = keyof typeof PART_META;

export const OPTIONS: Record<PartKey, Option[]> = {
  attention: [
    { id: 'landscapes', label: 'Beautiful landscapes and natural scenery', icon: '🌄' },
    { id: 'buildings', label: 'Interesting buildings and architecture', icon: '🏛️' },
    { id: 'history', label: 'Places with fascinating histories', icon: '📜' },
    { id: 'geography', label: 'Unusual geographical features', icon: '🪨' },
    { id: 'wildlife', label: 'Wildlife and nature', icon: '🐒' },
    { id: 'hidden', label: 'Hidden places and unexpected discoveries', icon: '🗝️' },
    { id: 'photography', label: 'Beautiful spots for photography', icon: '📷' },
    { id: 'culture', label: 'Interesting local culture and communities', icon: '🎭' },
    { id: 'relax', label: 'Places to relax and spend time', icon: '🍃' },
    { id: 'unusual', label: 'Unusual attractions and experiences', icon: '✨' },
  ],
  experiencesWanted: [
    { id: 'beautiful-view', label: 'Finding somewhere beautiful and enjoying the view', icon: '🌅' },
    { id: 'explore-new', label: 'Exploring somewhere I’ve never been', icon: '🧭' },
    { id: 'learn', label: 'Learning something interesting about a place', icon: '📖' },
    { id: 'peaceful-time', label: 'Going somewhere peaceful and enjoying the quiet', icon: '🕊️' },
    { id: 'friends-fun', label: 'Finding somewhere fun to experience with friends', icon: '👯' },
    { id: 'family-fun', label: 'Discovering somewhere interesting with family', icon: '👨‍👧' },
    { id: 'photography-b', label: 'Taking photographs and capturing beautiful moments', icon: '📷' },
    { id: 'adventure-no-plan', label: 'Going on an adventure without a particular plan', icon: '🎒' },
  ],
  placeTypes: [
    { id: 'forests', label: 'Forests, gardens and nature reserves', icon: '🌳' },
    { id: 'lakes', label: 'Lakes, rivers and waterfalls', icon: '🏞️' },
    { id: 'mountains', label: 'Mountains, hills and scenic viewpoints', icon: '⛰️' },
    { id: 'beaches', label: 'Beaches and coastal environments', icon: '🏖️' },
    { id: 'historic-towns', label: 'Historical towns and landmarks', icon: '🏰' },
    { id: 'neighbourhoods', label: 'Interesting neighbourhoods and city spaces', icon: '🏙️' },
    { id: 'caves', label: 'Caves and unusual geological formations', icon: '🕳️' },
    { id: 'parks', label: 'Parks and recreational spaces', icon: '⛲' },
    { id: 'museums', label: 'Museums and cultural attractions', icon: '🏛️' },
    { id: 'everything', label: 'A little bit of everything', icon: '🌍' },
  ],
  values: [
    { id: 'beauty', label: 'The beauty of the environment', icon: '🌸' },
    { id: 'learning', label: 'The opportunity to learn something new', icon: '💡' },
    { id: 'peace', label: 'The peace and atmosphere of the place', icon: '🕊️' },
    { id: 'excitement', label: 'The excitement of discovering somewhere unfamiliar', icon: '🎢' },
    { id: 'people', label: 'The opportunity to spend time with people I love', icon: '💛' },
    { id: 'stories', label: 'The stories and history behind the location', icon: '📚' },
    { id: 'photographs', label: 'Having something memorable to photograph', icon: '📷' },
    { id: 'different-feeling', label: 'The feeling of being somewhere different', icon: '🦋' },
  ],
  adventurousness: [
    { id: 'spontaneous', label: 'I love spontaneous adventures. Just tell me where to go.', icon: '🚀' },
    { id: 'enjoy-expect', label: 'I enjoy exploring, but I like knowing what to expect.', icon: '🗺️' },
    { id: 'prefer-familiar', label: 'I prefer places that are familiar and comfortable.', icon: '🛋️' },
    { id: 'open-when-catches', label: 'I’m open to discovering new places when something catches my attention.', icon: '👀' },
  ],
  distancePref: [
    { id: 'walking', label: 'Somewhere within walking distance', icon: '🚶' },
    { id: '15-30', label: 'Around 15–30 minutes away', icon: '🚲' },
    { id: '30-60', label: 'Around 30–60 minutes away', icon: '🚗' },
    { id: 'further', label: 'I’m happy to travel further for something worthwhile', icon: '🧳' },
    { id: 'depends', label: 'It depends on the experience', icon: '🤷' },
  ],
  company: [
    { id: 'mostly_own', label: 'Mostly on my own', icon: '🚶' },
    { id: 'with-friends', label: 'With friends', icon: '👯' },
    { id: 'with-partner', label: 'With my partner', icon: '💞' },
    { id: 'with-children', label: 'With family and children', icon: '👨‍👧' },
    { id: 'occasions', label: 'It depends on the occasion', icon: '🎉' },
  ],
  needs: [
    { id: 'accessible', label: 'Accessibility requirements', icon: '♿' },
    { id: 'children', label: 'Places suitable for children', icon: '🧸' },
    { id: 'pets', label: 'Pet-friendly locations', icon: '🐾' },
    { id: 'transit', label: 'Public transport accessibility', icon: '🚌' },
    { id: 'budget', label: 'Budget-friendly experiences', icon: '🪙' },
    { id: 'facilities', label: 'Places with available facilities', icon: '🚻' },
    { id: 'hours', label: 'Opening hours and availability', icon: '🕘' },
    { id: 'safety', label: 'Safety and visitor restrictions', icon: '🛡️' },
  ],
};

const LABEL: Record<string, string> = Object.fromEntries(
  Object.values(OPTIONS).flat().map((o) => [o.id, o.label]),
);
export const optionLabel = (id: string) => LABEL[id] ?? id;

const COMPANY_LABEL: Record<string, string> = {
  mostly_own: 'Mostly on their own',
  'with-friends': 'With friends',
  'with-partner': 'With a partner',
  'with-children': 'With family and children',
  occasions: 'It depends on the occasion',
};
export const companyLabel = (id: string) => COMPANY_LABEL[id] ?? id;

const ADVENTURE_STYLE: Record<string, string> = {
  spontaneous: 'Spontaneous — say the word and they’re gone',
  'enjoy-expect': 'Enjoys exploring, but likes knowing what to expect',
  'prefer-familiar': 'Prefers familiar, comfortable places',
  'open-when-catches': 'Opens up when something catches their eye',
};
export const adventureStyle = (id: string) => ADVENTURE_STYLE[id] ?? 'Still figuring it out — as they should';

export const DISTANCE_LABEL: Record<string, string> = {
  walking: 'Within walking distance',
  '15-30': '15–30 minutes away',
  '30-60': '30–60 minutes away',
  further: 'Happy to travel further for something worthwhile',
  depends: 'Depends on the experience',
};
