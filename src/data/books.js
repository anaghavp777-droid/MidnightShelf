// Static bundled artwork for titles with bespoke oil-painting plates.
// Titles without a local plate seamlessly display Project Gutenberg covers inside the clothbound frame.
export const HERO_ART = require('../../assets/art/book_244.jpg');

const ART = {
  345: require('../../assets/art/book_345.jpg'),
  43: require('../../assets/art/book_43.jpg'),
  209: require('../../assets/art/book_209.jpg'),
  1661: require('../../assets/art/book_1661.jpg'),
  2852: require('../../assets/art/book_2852.jpg'),
  244: require('../../assets/art/book_244.jpg'),
};

export const GENRES = ['Horror', 'Detective', 'Psychological'];

export const GENRE_META = {
  Horror: {
    symbol: '☾',
    tagline: 'Candlelit dread, monsters & haunted halls',
  },
  Detective: {
    symbol: '◈',
    tagline: 'Foggy streets, clues & sharp deduction',
  },
  Psychological: {
    symbol: '✦',
    tagline: 'Obsession, conscience & fractured minds',
  },
};

const BOOK_EXTRAS = {
  345: {
    color: '#4F1B26',
    mood: 'Gothic Vampire',
    blurb: 'A lawyer’s journey to a remote Transylvanian castle awakens an ancient shadow over Victorian London.',
  },
  84: {
    color: '#1E3142',
    mood: 'Stormy Sci-Horror',
    blurb: 'A scientist defies death on a lightning-lit night, only to be haunted by the soul he brought to life.',
  },
  43: {
    color: '#1C3530',
    mood: 'Victorian Duality',
    blurb: 'A respected London doctor brews a tonic that splits conscience from appetite across midnight alleys.',
  },
  209: {
    color: '#342442',
    mood: 'Haunted Manor',
    blurb: 'A young governess arrives at a quiet estate where the twilight shadows seem to hold watching eyes.',
  },
  1661: {
    color: '#1B2D45',
    mood: 'Baker Street Cases',
    blurb: 'Twelve classic mysteries solved through keen observation, tobacco smoke, and brilliant deduction.',
  },
  2852: {
    color: '#25313A',
    mood: 'Moorland Mystery',
    blurb: 'Legend whispers of a spectral hound prowling the mist-shrouded tors around Baskerville Hall.',
  },
  244: {
    color: '#4D2228',
    mood: 'First Holmes Case',
    blurb: 'The fateful meeting of Holmes and Watson opens with a perplexing crime in a deserted London house.',
  },
  155: {
    color: '#1E3E33',
    mood: 'Stolen Relic',
    blurb: 'When a fabled diamond vanishes on a birthday night, every household guest becomes a suspect.',
  },
  174: {
    color: '#3E233A',
    mood: 'Dark Vanity',
    blurb: 'A young aristocrat stays forever radiant while his hidden portrait absorbs every secret sin.',
  },
  2554: {
    color: '#242A3E',
    mood: 'Guilt & Conscience',
    blurb: 'Along rain-slicked St. Petersburg canals, one desperate act spirals into a duel of mind and mercy.',
  },
  1952: {
    color: '#5B4522',
    mood: 'Surreal Classic',
    blurb: 'Confined to an upstairs room, a narrator grows obsessed with the shifting shapes behind yellow paper.',
  },
  600: {
    color: '#362A24',
    mood: 'Confessional Noir',
    blurb: 'From a candlelit cellar desk, a biting solitary thinker wrestles with pride, spite, and free will.',
  },
};

const book = (id, genre, title, author) => ({
  id,
  genre,
  title,
  author,
  art: ART[id] || null,
  ...(BOOK_EXTRAS[id] || { color: '#2B2338', mood: genre, blurb: '' }),
});

export const SHELF = [
  book(345, 'Horror', 'Dracula', 'Bram Stoker'),
  book(84, 'Horror', 'Frankenstein', 'Mary Shelley'),
  book(43, 'Horror', 'Jekyll and Hyde', 'R. L. Stevenson'),
  book(209, 'Horror', 'The Turn of the Screw', 'Henry James'),
  book(1661, 'Detective', 'Adventures of Sherlock Holmes', 'Arthur Conan Doyle'),
  book(2852, 'Detective', 'The Hound of the Baskervilles', 'Arthur Conan Doyle'),
  book(244, 'Detective', 'A Study in Scarlet', 'Arthur Conan Doyle'),
  book(155, 'Detective', 'The Moonstone', 'Wilkie Collins'),
  book(174, 'Psychological', 'The Picture of Dorian Gray', 'Oscar Wilde'),
  book(2554, 'Psychological', 'Crime and Punishment', 'Fyodor Dostoevsky'),
  book(1952, 'Psychological', 'The Yellow Wallpaper', 'C. P. Gilman'),
  book(600, 'Psychological', 'Notes from Underground', 'Fyodor Dostoevsky'),
];

export function enrichBooks(remoteList) {
  if (!Array.isArray(remoteList) || remoteList.length === 0) return SHELF;
  return remoteList.map((b) => book(b.id, b.genre, b.title, b.author));
}
