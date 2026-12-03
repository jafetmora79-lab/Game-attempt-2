/* Side-scrolling camera. The world is B.K.WW pixels wide, the view K.W. The camera follows the midpoint of the fighters with smoothing,
   a hard guarantee that both stay on screen (K.MAXSEP keeps them within one view), and integer output so pixels never shimmer. No zoom: art stays 1:1. */
(function () {
  const B = window.BTK, K = B.K;
  B.Camera = class Camera {
    constructor() { this.x = (K.WW - K.W) / 2; this.target = this.x; this.margin = 70; this.k = 0.14; this.max = 14; this.bounds = { l: 0, r: K.WW }; }
    snap(fighters) { this.aim(fighters); this.x = this.target; }
    aim(fighters) {
      const xs = fighters.map(f => f.x), mid = (Math.min(...xs) + Math.max(...xs)) / 2; this.target = this.clamp(mid - K.W / 2);
    }
    clamp(x) { return Math.max(this.bounds.l, Math.min(this.bounds.r - K.W, x)); }
    update(fighters) {
      this.aim(fighters); let d = (this.target - this.x) * this.k; d = Math.max(-this.max, Math.min(this.max, d)); this.x += d;
      // never let a fighter leave the view
      const xs = fighters.map(f => f.x), lo = Math.min(...xs) - this.margin, hi = Math.max(...xs) + this.margin;
      if (lo < this.x) this.x = lo; if (hi > this.x + K.W) this.x = hi - K.W;
      this.x = this.clamp(this.x);
    }
    get ix() { return Math.round(this.x); }
  };
})();
