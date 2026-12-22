// src/pixel/scenes.js: every pixel animation, what it shows, and the line under its title card.
import * as train from './last-train-home.js';
import * as glass from './tapping-on-glass.js';
import * as boats from './paper-boats.js';
import * as kitchen from './sunday-kitchen.js';
import * as harbour from './harbour-lights.js';
import * as road from './long-way-round.js';
import * as gate from './rusty-gate.js';
import * as hdBoats from './hd/paper-boats.js';
import * as hdKitchen from './hd/sunday-kitchen.js';
import * as hdHarbour from './hd/harbour-lights.js';
import * as hdRoad from './hd/long-way-round.js';
import * as hdGate from './hd/rusty-gate.js';

export const SCENES = {
  // the detailed versions (round 21): twice the pixels and many more shades
  'hd/harbour-lights': [hdHarbour, 'Detailed: the harbour at night, mirrored in the water'],
  'hd/paper-boats': [hdBoats, 'Detailed: the paper boat, brick terraces, a park river and the sea'],
  'hd/sunday-kitchen': [hdKitchen, 'Detailed: the Sunday kitchen, the radio, toast and pancakes'],
  'hd/long-way-round': [hdRoad, 'Detailed: the pickup and its dog, afternoon to morning'],
  'hd/rusty-gate': [hdGate, 'Detailed: the farmyard at sundown, two players and the gate'],
  'paper-boats': [boats, 'A paper boat from the gutter after the rain, down a sunny river and out to sea'],
  'sunday-kitchen': [kitchen, 'A Sunday morning kitchen: the radio plays, toast pops, pancakes flip'],
  'harbour-lights': [harbour, 'A harbour at night: every note of the tune lights a bulb over the quay'],
  'long-way-round': [road, 'An old pickup takes the long road home, from a golden afternoon to morning'],
  'rusty-gate': [gate, 'A farmyard at sundown: two players pass the tune, the gate swings on the shuffle'],
  'last-train-home': [train, 'A night train through the city, a tunnel, fireworks by the sea and sunrise'],
  'tapping-on-glass': [glass, 'Rain on a window at night: every tapped note is a drop'],
};
// the small line on each title card
export const ABOUT = {
  'paper-boats': 'POP ROCK · G MAJOR · 116 BPM',
  'sunday-kitchen': 'SOUL · F MAJOR · 100 BPM',
  'harbour-lights': 'BOSSA NOVA · C MAJOR · 128 BPM',
  'long-way-round': 'COUNTRY BALLAD · D MAJOR · 12/8',
  'rusty-gate': 'TWELVE-BAR BLUES · A · SHUFFLE',
  'last-train-home': 'NIGHT DRIVE ROCK',
  'tapping-on-glass': 'CLEAN GUITAR AND RAIN',
};
