// Test fixture: functions whose cyclomatic complexity (CC) was worked out by hand.
import fs from 'fs';
import { join, resolve } from 'path';
import * as helpers from './helpers.js';
export { format } from './format';
const config = require('./config');
const lazy = () => import('./lazy.js');

export function classify(n) { // CC 4 = 1 + if + else if + &&
  if (n > 0 && n < 10) {
    return 'small';
  } else if (n >= 10) {
    return 'big';
  }
  return 'none';
}

export const pick = (a, b) => a ?? b; // CC 2 = 1 + ??

function loops(items) { // CC 5 = 1 + for + for...of + while + do...while
  for (let i = 0; i < items.length; i++) {}
  for (const x of items) {}
  while (items.length) { items.pop(); }
  do {} while (false);
  return items.map((x) => (x ? 1 : 0)); // the callback is measured on its own: CC 2
}

class Shape {
  area(kind) { // CC 4 = 1 + case + case + catch   (default is not counted)
    try {
      switch (kind) {
        case 'circle': return 3;
        case 'square': return 4;
        default: return 0;
      }
    } catch (e) {
      return -1;
    }
  }
}

module.exports.run = function () { // CC 2 = 1 + ||
  return config || {};
};

const mode = process.env.MODE ? 'a' : 'b'; // top-level decision -> module complexity 2
