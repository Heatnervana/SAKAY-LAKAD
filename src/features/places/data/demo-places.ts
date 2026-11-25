import type { DemoPlace } from '../domain/place';

// Synthetic, bundled content only. No locations, fares or verification claims.
export const demoPlaces: readonly DemoPlace[] = [
  {
    id: 'demo-falls',
    name: 'Demo Falls',
    category: 'waterfall',
    area: 'Fictional demo area',
    description:
      'Imagine a shaded path, the sound of falling water, and a quiet spot to pause. This fictional waterfall is a first look at how you’ll discover a destination in Sakay Lakad.',
  },
  {
    id: 'demo-shore',
    name: 'Demo Shore',
    category: 'beach',
    area: 'Fictional demo area',
    description:
      'Imagine a short ride out of town and a walk toward an open stretch of coast. This fictional beach is here to help you explore the app; it is not a real destination.',
  },
];
