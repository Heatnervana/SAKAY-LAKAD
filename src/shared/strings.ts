export const strings = {
  app: 'Sakay Lakad',
  demo: 'Demo preview',
  exploreTab: 'Explore',
  savedTab: 'Saved',
  profileTab: 'Profile',
  exploreTitle: 'Where to next?',
  exploreSubtitle: 'A little ride. A little walk. A new place to discover.',
  searchLabel: 'Search destinations',
  searchPlaceholder: 'Find your next stop',
  clearSearch: 'Clear search',
  categories: { all: 'All places', waterfall: 'Waterfalls', beach: 'Beaches' },
  placesTitle: 'A first look around',
  demoNotice:
    'These places are fictional. Try the preview; don’t use it for a real trip.',
  noResultsTitle: 'No places found',
  noResultsBody: 'Try a different name or browse all demo places.',
  resetSearch: 'Reset search and filters',
  openPlace: (name: string) => `Explore ${name}`,
  previewLabel: 'Sample destination',
  noPhoto: 'Illustration · not a location photo',
  placeTitle: 'About this place',
  backToExplore: 'Explore places',
  missingPlaceTitle: 'This place isn’t in the demo',
  missingPlaceBody:
    'Head back to Explore to find the available sample destinations.',
  savedTitle: 'Your next adventure, kept close.',
  savedEmptyTitle: 'No saved trips yet',
  savedEmptyBody:
    'Open directions for Demo Falls and tap Save offline to keep a copy on this device.',
  profileTitle: 'Make room for the journey.',
  guestTitle: 'You’re exploring as a guest',
  guestBody:
    'No account is needed to browse this demo. Sign-in and place contributions will come later.',
  aboutTitle: 'A companion for the way we travel',
  aboutBody:
    'Sakay Lakad is taking shape around a simple idea: help you understand the ride, the transfers, and the walk to somewhere new.',
  previewTitle: 'In this preview',
  previewBody:
    'Explore fictional places, follow the Demo Falls route, and save a copy of the directions.',
  version: 'Sakay Lakad · 0.1.0',
  notFoundTitle: 'A different path awaits',
  notFoundBody: 'That screen isn’t available. Start again with Explore.',
  fontFallback:
    'Using your device’s font because the bundled fonts could not load.',
} as const;
