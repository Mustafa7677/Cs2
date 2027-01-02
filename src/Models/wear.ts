/** What the two sides wear. Their colours lie on opposite sides of the circle, so that one can tell them apart from afar and in the shade. */
import type { RGB } from './meshKit.ts';

export type Look = 'att' | 'def';
/** Coat, sleeves, trousers and boots, gloves and the pads on them. */
export const WEAR: Readonly<Record<Look, Readonly<Record<'coat' | 'sleeve' | 'legs' | 'boot' | 'glove' | 'pad', RGB>>>> = {
  att: { coat: [0.44, 0.072, 0.048], sleeve: [0.58, 0.36, 0.16], legs: [0.42, 0.26, 0.135], boot: [0.23, 0.2, 0.2], glove: [0.55, 0.47, 0.4], pad: [0.42, 0.3, 0.22] },
  def: { coat: [0.08, 0.2, 0.4], sleeve: [0.09, 0.185, 0.35], legs: [0.09, 0.185, 0.35], boot: [0.12, 0.19, 0.31], glove: [0.27, 0.32, 0.38], pad: [0.17, 0.18, 0.19] },
};
