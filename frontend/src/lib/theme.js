// Data colours for light and dark mode.
// Each mode has its own checked colour steps (not an automatic inversion):
//   - Risk scale: one hue (red). Low risk fades into the background, high risk stands out most.
//     Light mode: pale -> dark red.  Dark mode: dark -> bright red.
//     One hue that only changes lightness stays readable for colour-blind viewers.
//   - Label text on each risk step is the more readable of light/dark text (APCA contrast).
//   - Highlight colours: blue = files the selected file uses, orange = files that use it.
import { useComputedColorScheme } from '@mantine/core';

const RANGES = [
  [0, 20],
  [20, 40],
  [40, 60],
  [60, 80],
  [80, 100],
];
const steps = (pairs) => pairs.map(([fill, text], i) => ({ min: RANGES[i][0], max: RANGES[i][1], fill, text }));

export const PALETTES = {
  light: {
    risk: steps([
      ['#ffe3e3', '#191919'],
      ['#ffa8a8', '#191919'],
      ['#ff6b6b', '#ffffff'],
      ['#e03131', '#ffffff'],
      ['#a61e1e', '#ffffff'],
    ]),
    uses: '#257de0',
    usedBy: '#f47230',
    chart: '#257de0',
    ink: '#191919',
    inkSecondary: '#666666',
    axis: '#c2c2c2',
    canvas: '#ffffff',
    dots: '#e7e7e7',
    edge: '#b4b4b4',
    nodeBorder: 'rgba(11, 11, 11, 0.28)',
    selectedBorder: '#191919',
    swatchBorder: 'rgba(11, 11, 11, 0.2)',
    minimapMask: 'rgba(240, 240, 240, 0.6)',
    minimapStroke: '#9a9a9a',
  },
  dark: {
    risk: steps([
      ['#4d2426', '#efefef'],
      ['#7d2b2f', '#efefef'],
      ['#b23238', '#efefef'],
      ['#e5484d', '#efefef'],
      ['#ff8f8f', '#191919'],
    ]),
    uses: '#338ced',
    usedBy: '#e76624',
    chart: '#338ced',
    ink: '#efefef',
    inkSecondary: '#9c9c9c',
    axis: '#474747',
    canvas: '#242424',
    dots: '#333333',
    edge: '#5e5e5e',
    nodeBorder: 'rgba(255, 255, 255, 0.22)',
    selectedBorder: '#efefef',
    swatchBorder: 'rgba(255, 255, 255, 0.2)',
    minimapMask: 'rgba(20, 20, 20, 0.6)',
    minimapStroke: '#5e5e5e',
  },
};

/** The colours for the current mode (light or dark). */
export function usePalette() {
  return PALETTES[useComputedColorScheme('light')];
}

/** Colour step for a risk score between 0 and 1. */
export function riskStep(score, palette) {
  const points = score * 100;
  return palette.risk.find((s) => points < s.max) ?? palette.risk[palette.risk.length - 1];
}
