/** A body that stands, walks or crouches with a weapon in its hands. */
import { carry } from '../Animation/carry.ts';
import { Figure, type Posture } from '../Animation/figure.ts';
import { CAM } from '../Config/index.ts';

const STAND: Posture = { pitch: 0, eye: CAM.standEye, duck: 0, vf: 0, vl: 0, gait: 0, ground: true };
export const make = (p: Partial<Posture> = {}, id = 'qasqyr'): Figure => { const f = new Figure(); f.solve({ ...STAND, ...p }, carry(id)); return f; };
