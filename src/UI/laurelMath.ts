/** Says which piece of news stands on the screen, and for how long. */

/** Seconds for which one stays, between two of them, and after which it has been read. */
const STAY = 3.2, BETWEEN = 0.35, READ = 1.6;

/** One after another, and never while there is no room for them. */
export class Teller<T> {
  /** What stands there. */ now: T | null = null; private next: () => T | null; private t = 0; private wait = 0; /** It had to give way before anybody could read it. */ private again: T | null = null;
  constructor(next: () => T | null) { this.next = next; }
  /** Call once per picture; `free`: there is room for it. True if something else stands there than before. */
  frame(dt: number, free: boolean): boolean {
    if (this.now !== null) { this.t += dt; if (free && this.t < STAY) return false; if (!free && this.t < READ) this.again = this.now; this.now = null; this.wait = BETWEEN; return true; }
    this.wait -= dt; if (!free || this.wait > 0) return false; this.now = this.again ?? this.next(); this.again = null; this.t = 0; return this.now !== null;
  }
  /** Everything that nobody has read yet; it is not told any more. */
  rest(): T[] { const o: T[] = []; if (this.now !== null && this.t < READ) o.push(this.now); else if (this.again !== null) o.push(this.again); this.now = this.again = null; for (let n = this.next(); n !== null; n = this.next()) o.push(n); return o; }
}
