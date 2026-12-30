  kok = (e) => { if (e) this.r = e; };
  q(k) { return this.r ? this.r.querySelector('[data-a="' + k + '"]') : null; }
  hepsi(k) { return this.r ? [...this.r.querySelectorAll('[data-a="' + k + '"]')] : []; }
  // hareketi azalt açıkken öğe zaten son yerinde durur
  oyna(k, kareler, sure, sec) {
    const e = typeof k === 'string' ? this.q(k) : k; if (!e || !e.animate || this.hizli || sakin()) return null;
    const a = e.animate(kareler, Object.assign({ duration: sure, easing: SERT, fill: 'backwards' }, sec || {}));
    (this.oynayan = this.oynayan || []).push(a); return a;
  }
  sonra(ms, f) {
    if (this.hizli || sakin() || ms <= 0) { f(); return; }
    const x = { son: Date.now() + ms, f }; x.t = setTimeout(() => { this.bekler = (this.bekler || []).filter((y) => y !== x); f(); }, ms);
    (this.bekler = this.bekler || []).push(x);
  }
  // dokununca gösteri biter, her şey son hâline gelir
  atla() {
    const b = (this.bekler || []).sort((x, y) => x.son - y.son); this.bekler = []; this.hizli = true;
    (this.oynayan || []).forEach((a) => { try { a.finish(); } catch (e) { a.cancel(); } }); this.oynayan = [];
    b.forEach((x) => { clearTimeout(x.t); x.f(); }); this.hizli = false;
  }
  birak() { (this.bekler || []).forEach((x) => clearTimeout(x.t)); this.bekler = []; (this.oynayan || []).forEach((a) => a.cancel()); this.oynayan = []; }
  componentWillUnmount() { this.birak(); if (this.dur) this.dur(); }
