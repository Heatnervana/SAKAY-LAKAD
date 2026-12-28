import { strings } from '@/shared/strings';

// Each tab's title, by its route name. The first is the tab a page opened by
// its address returns to.
export const tabTitles = {
  index: strings.exploreTab,
  saved: strings.savedTab,
  profile: strings.profileTab,
} as const;

// The title of the open tab, which the header names as the way back from a
// page opened over the tabs. Before any tab has been opened it is Explore.
export function openTabTitle(tab: string | undefined) {
  return tabTitles[tab as keyof typeof tabTitles] ?? tabTitles.index;
}

export const tabLabel = { fontSize: 14, lineHeight: 20 } as const;

const barPadding = 8;
// Bottom Tabs pads each tab by 5 units top and bottom and gives the icon a
// 28-unit box; the bar draws a 1-unit top border.
const tabChrome = 5 + 28 + 5 + 1;

// A fixed bar height clips the label, so size it from the scaled label line.
export function tabBarLayout(fontScale: number, bottomInset: number) {
  return {
    height:
      barPadding * 2 +
      tabChrome +
      Math.ceil(tabLabel.lineHeight * fontScale) +
      bottomInset,
    paddingTop: barPadding,
    paddingBottom: barPadding + bottomInset,
  };
}
