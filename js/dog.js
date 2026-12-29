// The dog: five drawings on top of each other, moved by the stylesheet. One mood at a time.
// Drawn facing right; the stylesheet mirrors it, so it looks into the screen from its corner.
import { h, s } from './ui.js';
import { state } from './state.js';

const ART = {
  star: ['M12 1.500l2.900 7.600 7.600 2.900-7.600 2.900L12 22.500l-2.900-7.600L1.500 12l7.600-2.900z'],
  heart: ['M12 21C4 15 2 11 2 7.700A5 5 0 0 1 12 5.800 5 5 0 0 1 22 7.700C22 11 20 15 12 21z'],
  tear: ['M12 2c4 6 6.500 9.500 6.500 13a6.500 6.500 0 0 1-13 0C5.500 11.500 8 8 12 2z'],
  crown: ['M2 6.500l5.200 4.300L12 3.500l4.800 7.300L22 6.500 20 20H4z'],
  z: ['M5 4h14L6 20h14'],
  ask: ['M7 8.500a5 5 0 1 1 7.500 4.300c-1.700 1-2.500 1.900-2.500 3.700M12 21.300v.2'],
};
// [drawing, left %, top %, size %, starts this many seconds in]
const AROUND = {
  excited: [['star', 5, 14, 14, 0], ['star', 81, 8, 16, 0.4], ['star', 84, 72, 12, 0.8], ['star', 42, 3, 10, 0.95]],
  sleepy: [['z', 72, 24, 13, 0], ['z', 72, 24, 13, 1], ['z', 72, 24, 13, 2]],
  curious: [['ask', 78, 5, 18, 0]],
  loving: [['heart', 4, 34, 15, 0], ['heart', 81, 30, 17, 0.9], ['heart', 70, 14, 12, 1.7], ['heart', 14, 16, 12, 2.2]],
};
const ON_IT = { sad: [['tear', 32.5, 42, 7, 0]], proud: [['crown', 36, 1, 27, 0]] };

const extra = ([name, left, top, size, ahead]) => h('div', {
  class: `d-fx d-${name}`, style: { left: `${left}%`, top: `${top}%`, width: `${size}%`, 'animation-delay': `-${ahead}s` },
}, s('svg', { viewBox: '0 0 24 24' }, s('path', { d: ART[name][0] })));

// Moods: standby, content, happy, excited, sad, sleepy, curious, proud, loving
export const dog = (mood) => h('div', { class: `dog d-${mood}${state.settings.dogMoves ? '' : ' still'}`, 'aria-hidden': 'true' },
  h('div', { class: 'd-body' },
    ['content', 'calm', 'smile', 'sad', 'laugh'].map((f) => h('img', { class: `f-${f}`, src: `dog/${f}.webp`, alt: '' })),
    (ON_IT[mood] || []).map(extra)),
  (AROUND[mood] || []).map(extra));

// The dog speaks Spanish.
export const cuantos = (n, uno, varios = uno + 's') => `${n} ${n === 1 ? uno : varios}`;

// Comes up in the bottom right corner with one comment. Tapping it sends it away; so does opening another screen.
let leaving;
export function leave() {
  clearTimeout(leaving);
  document.getElementById('visit')?.remove();
}
export function visit({ mood, text }, { seconds = 7, ontap } = {}) {
  leave();
  document.body.append(h('div', { id: 'visit', role: 'status', onclick: () => { leave(); ontap?.(); } },
    h('p', { class: 'bubble', lang: 'es' }, text), dog(mood)));
  if (seconds) leaving = setTimeout(leave, seconds * 1000);
}

// Things the dog only comments on now and then: [chance in %, mood, text]. One draw decides between the lines of an event.
const CHANCES = {
  exercise: [[15, 'happy', '¡Buen trabajo!'], [15, 'happy', '¡Uno más hecho!'], [10, 'content', 'Muy bien. ¡A por el siguiente!'], [10, 'loving', '¡Me encanta ese esfuerzo!']],
  start: [[50, 'excited', '¡Vamos! Hoy lo damos todo.']],
  halfway: [[40, 'content', '¡Ya vas por la mitad!']],
  flip: [[40, 'curious', '¿Cambio de planes? ¡A ver qué tal!']],
  words: [[30, 'happy', '¡50 palabras ya! Sigue así.']],
};
export function maybe(event) {
  let draw = Math.random() * 100;
  for (const [chance, mood, text] of CHANCES[event]) {
    if (draw < chance) { visit({ mood, text }); return true; }
    draw -= chance;
  }
  return false;
}
