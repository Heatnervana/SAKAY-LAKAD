import { palettes } from './theme';

// WCAG 2.2 relative luminance and contrast ratio.
function luminance(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// Where an active control draws controlBorder: icons and checkboxes on the
// page, edges of inputs, chips and cards on a surface, and a pressed
// secondary button's edge on its fill. Disabled controls are exempt (1.4.11).
const behindControls = ['ground', 'surface', 'successGround'] as const;

describe.each(['light', 'dark'] as const)('%s theme', (scheme) => {
  const colors = palettes[scheme];
  test.each(behindControls)(
    'controlBorder icons and edges reach 3:1 on %s',
    (background) => {
      expect(
        contrast(colors.controlBorder, colors[background]),
      ).toBeGreaterThanOrEqual(3);
    },
  );
});
