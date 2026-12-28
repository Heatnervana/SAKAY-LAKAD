import { tabBarLayout, tabLabel, openTabTitle } from './tab-bar';

// Each tab pads itself by 5 units top and bottom and gives its icon a 28-unit
// box; the bar draws a 1-unit top border. The label needs one full line below.
const tabChrome = 5 + 28 + 5;

test('the tab bar leaves a full line for the label under the icon', () => {
  const { height, paddingTop, paddingBottom } = tabBarLayout(1, 0);
  expect(height - paddingTop - paddingBottom - 1).toBeGreaterThanOrEqual(
    tabChrome + tabLabel.lineHeight,
  );
});

test('larger text grows the bar by the scaled label line instead of clipping it', () => {
  for (const fontScale of [1.3, 2, 3.1]) {
    const { height, paddingTop, paddingBottom } = tabBarLayout(fontScale, 0);
    expect(height - paddingTop - paddingBottom - 1).toBeGreaterThanOrEqual(
      tabChrome + tabLabel.lineHeight * fontScale,
    );
  }
});

test('a bottom safe-area inset is added below the tabs, not taken from them', () => {
  const plain = tabBarLayout(1, 0);
  expect(tabBarLayout(1, 34)).toEqual({
    height: plain.height + 34,
    paddingTop: plain.paddingTop,
    paddingBottom: plain.paddingBottom + 34,
  });
});

test('the way back over the tabs is named after the open tab, else Explore', () => {
  expect(openTabTitle('saved')).toBe('Saved');
  expect(openTabTitle('profile')).toBe('Profile');
  expect(openTabTitle('index')).toBe('Explore');
  expect(openTabTitle(undefined)).toBe('Explore');
  expect(openTabTitle('unknown')).toBe('Explore');
});
