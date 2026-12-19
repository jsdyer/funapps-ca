"use strict";
(() => {
  // src/game/audio.ts
  function AudioContextCtor() {
    if (typeof window === "undefined") return null;
    const w = window;
    return w.AudioContext ?? w.webkitAudioContext ?? null;
  }
  var Sfx = class {
    ctx = null;
    master = null;
    muted = false;
    unlock() {
      const Ctor = AudioContextCtor();
      if (!Ctor) return;
      if (!this.ctx) {
        try { this.ctx = new Ctor(); } catch { return; }
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.7;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
    }
    resume() {
      if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
    }
    setMuted(muted) {
      this.muted = muted;
      if (!this.ctx || !this.master) return;
      this.master.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.02);
    }
    ok() {
      this.tone(523.25, 0.09, "triangle", 0.18, 0);
      this.tone(659.25, 0.12, "triangle", 0.16, 0.07);
    }
    bad() {
      this.noise(0.12, 0.12);
      this.tone(146, 0.16, "sine", 0.12, 0);
    }
    row() {
      [392, 493.88, 587.33, 784].forEach((freq, i) => {
        this.tone(freq, 0.14, "triangle", 0.14, i * 0.07);
      });
    }
    horn() {
      this.tone(98, 0.55, "sawtooth", 0.06, 0);
      this.tone(73, 0.7, "sine", 0.08, 0.02);
    }
    tick() {
      this.tone(880, 0.045, "square", 0.04, 0);
    }
    tone(freq, dur, type, gain, delay) {
      if (!this.ctx || !this.master || this.muted) return;
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      amp.gain.setValueAtTime(1e-4, t);
      amp.gain.exponentialRampToValueAtTime(gain, t + 0.02);
      amp.gain.exponentialRampToValueAtTime(1e-4, t + dur);
      osc.connect(amp);
      amp.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
      osc.onended = () => {
        osc.disconnect();
        amp.disconnect();
      };
    }
    noise(dur, gain) {
      if (!this.ctx || !this.master || this.muted) return;
      const length = Math.floor(this.ctx.sampleRate * dur);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const amp = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      amp.gain.value = gain;
      src.connect(filter);
      filter.connect(amp);
      amp.connect(this.master);
      src.start();
      src.onended = () => {
        src.disconnect();
        filter.disconnect();
        amp.disconnect();
      };
    }
  };

  // src/game/paints.ts
  var PAINTS = [
    { id: "bakeapple", name: "Bakeapple", hex: "#E6A01D" },
    { id: "dory", name: "Dory Red", hex: "#E24B3B" },
    { id: "harbour", name: "Harbour", hex: "#1C8A84" },
    { id: "saltbox", name: "Saltbox", hex: "#3E8C45" },
    { id: "blueberry", name: "Blueberry", hex: "#3C4EBF" },
    { id: "berry", name: "Partridgeberry", hex: "#C4476C" }
  ];
  var HOUSE_COUNT = 5;
  var STREETS = [
    "Gower Street",
    "Duckworth Street",
    "Bond Street",
    "Prescott Street",
    "Victoria Street",
    "Military Road",
    "Cathedral Street",
    "Temperance Street",
    "The Battery",
    "Signal Hill Road"
  ];
  var BY_ID = new Map(PAINTS.map((paint) => [paint.id, paint]));
  function paintById(id) {
    return BY_ID.get(id);
  }
  var POSTER = ["dory", "bakeapple", "harbour", "blueberry", "berry"];

  // src/game/draw.ts
  var WEATHERED = "#C9C2B4";
  var TRIM = "#F7F1E6";
  var ROOF = "#2E3438";
  var INK = "#1A2A30";
  function drawStreet(ctx, w, h, state, t, insets, specks, floaters, reduced, mix) {
    if (reduced) t = 0;
    const fog = state.tour || state.phase === "title" ? 0.06 :
      state.phase === "over" ? 0.72 : 0.08 + (1 - Math.min(1, state.timeLeft / ROUND_SECONDS)) * 0.42;
    let boxes;
    if (mix && w > 0 && h > 0) {
      // Same front-on gables and input layout as Flat. Keep the controls
      // out of the print pass so even a tiny pixel scene has sharp labels.
      mix.stage.draw(ctx, w, h, mix.look, (c, art) => {
        art.coast("stjohns", 0, 0, w, h);
        boxes = houses(c, w, h, state, t, insets, reduced, art, mix.look);
      });
    } else {
      sky(ctx, w, h, t, reduced);
      const titleView = state.phase !== "play" && w > 630 && h > 450;
      const view = titleView ? {...insets,bottom:insets.card+60} : insets;
      headland(ctx, w, h, view);
      water(ctx, w, h, t, view, reduced);
      boxes = houses(ctx, w, h, state, t, insets, reduced);
    }
    if (state.phase === "play") boxes.forEach(({chipX,chipY,scale,ground},i) => {
      const house = state.houses[i];
      if (house.locked || !house.target) return;
      const number = state.palette.indexOf(house.target)+1;
      jellybean(ctx,chipX,chipY,paintById(house.target).hex,scale,number);
      if (!insets.touch) keyHint(ctx,i,chipX,ground+16);
    });
    fogVeil(ctx, w, h, fog, t, reduced);
    specksDraw(ctx, specks);
    floatersDraw(ctx, floaters);
    return boxes;
  }
  function sky(ctx, w, h, t, reduced) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#7EB4C4");
    g.addColorStop(0.42, "#F0D2AE");
    g.addColorStop(0.72, "#F6E4C8");
    g.addColorStop(1, "#E7D3B4");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const sunY = h * 0.28 + (reduced ? 0 : Math.sin(t * 0.25) * 4);
    const sun = ctx.createRadialGradient(w * 0.18, sunY, 8, w * 0.18, sunY, w * 0.28);
    sun.addColorStop(0, "rgba(255, 236, 196, 0.95)");
    sun.addColorStop(0.35, "rgba(255, 196, 120, 0.35)");
    sun.addColorStop(1, "rgba(255, 196, 120, 0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    blob(ctx, w * 0.62, h * 0.16, 70, 18, t);
    blob(ctx, w * 0.74, h * 0.2, 110, 22, t + 2);
    blob(ctx, w * 0.48, h * 0.12, 80, 14, t + 4);
  }
  function blob(ctx, x, y, rx, ry, t) {
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(t * 0.15) * 8, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function headland(ctx, w, h, insets) {
    const base = insets.top + (h - insets.top - insets.bottom) * 0.46;
    ctx.fillStyle = "#8EAAA8";
    ctx.beginPath();
    ctx.moveTo(0, base + 30);
    ctx.quadraticCurveTo(w * 0.25, base - 20, w * 0.48, base + 10);
    ctx.quadraticCurveTo(w * 0.68, base + 36, w, base - 8);
    ctx.lineTo(w, base + 80);
    ctx.lineTo(0, base + 80);
    ctx.fill();
    ctx.fillStyle = "#6E908C";
    ctx.beginPath();
    ctx.moveTo(w * 0.62, base + 18);
    ctx.lineTo(w * 0.78, base - 36);
    ctx.lineTo(w * 0.96, base + 8);
    ctx.lineTo(w * 0.7, base + 28);
    ctx.fill();
    const tx = w * 0.8;
    const ty = base - 31;
    ctx.fillStyle = "#af302d";
    ctx.beginPath();
    ctx.moveTo(tx, ty - 49);
    ctx.lineTo(tx + Math.min(22, w * .05), ty - 45);
    ctx.lineTo(tx, ty - 41);
    ctx.fill();
    ctx.fillStyle = "#5c7976";
    ctx.fillRect(tx - 12, ty - 10, 24, 19);
    ctx.fillStyle = "#D9D1C3";
    ctx.fillRect(tx - 7, ty - 28, 14, 30);
    ctx.fillStyle = "#C4B8A6";
    ctx.fillRect(tx - 9, ty - 32, 18, 5);
    ctx.fillStyle = "#EFE8DC";
    ctx.fillRect(tx - 4, ty - 40, 8, 9);
    ctx.fillStyle = INK;
    ctx.fillRect(tx - 0.6, ty - 52, 1.4, 14);
  }
  function water(ctx, w, h, t, insets, reduced) {
    const y = insets.top + (h - insets.top - insets.bottom) * 0.58;
    const g = ctx.createLinearGradient(0, y, 0, h);
    g.addColorStop(0, "#2A8E93");
    g.addColorStop(1, "#165860");
    ctx.fillStyle = g;
    ctx.fillRect(0, y, w, h - y);
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const yy = y + 18 + i * 16;
      for (let x = 0; x <= w; x += 12) {
        const wave = reduced ? 0 : Math.sin(x * 0.03 + t * 1.4 + i) * 3;
        if (x === 0) ctx.moveTo(x, yy + wave);
        else ctx.lineTo(x, yy + wave);
      }
      ctx.stroke();
    }
    dory(ctx, w * 0.16, y + 36, t, reduced);
  }
  function dory(ctx, x, y, t, reduced) {
    const bob = reduced ? 0 : Math.sin(t * 1.3) * 2;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.fillStyle = "#E24B3B";
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.quadraticCurveTo(0, 12, 26, 0);
    ctx.quadraticCurveTo(0, 6, -22, 0);
    ctx.fill();
    ctx.fillStyle = "#F4E7D2";
    ctx.fillRect(-2, -16, 3, 16);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.moveTo(1, -16);
    ctx.lineTo(16, -6);
    ctx.lineTo(1, -4);
    ctx.fill();
    ctx.restore();
  }
  function houses(ctx, w, h, state, t, insets, reduced, art, look) {
    const poster = state.phase !== "play";
    const bandTop = insets.top + (poster ? 0 : h > 410 ? 37 : h > 340 || w < 530 ? 20 : 2);
    const bandBot = poster ? Math.max(h * .4, h - insets.card) : h - insets.bottom - (state.tour ? 0 : 8);
    const bandH = Math.max(85, bandBot - bandTop);
    // Fit the uphill roof and paint cue in the space above the pots.
    const rise = Math.min(bandH * 0.18, 78);
    const floor = bandH - (poster ? 19 : 28);
    const houseLimit = (floor - rise - 5) / (poster ? 1.9 : 2.53);
    const avail = Math.min(w * 0.94, 980, Math.max(poster ? 25 : 40, houseLimit) * 4.72);
    const hw = avail / 4.72;
    const step = hw * 0.9;
    const total = step * 4 + hw;
    const x0 = (w - total) / 2;
    const spare = Math.max(0, floor - rise - hw * (poster ? 1.9 : 2.53));
    const base = bandTop + floor - spare * .35;
    const boxes = [];
    street(ctx, x0, base + 3, total, rise, w, h, look);
    for (let i = 0; i < state.houses.length; i++) {
      const house = state.houses[i];
      const x = x0 + i * step;
      const baseline = base - i / 4 * rise;
      const color = houseColor(house, state.phase, i);
      const hh = hw * 1.42;
      const lit = (house.locked && !!house.target) || (look && look.time !== "day");
      drawHouse(ctx, x, baseline, hw, hh, color, house.variant, t, reduced, lit, rise/7.2, art, look);
      const chipX = x + hw * 0.5;
      const bob = reduced ? 0 : Math.sin(t * 3 + i) * 2.5;
      const chipY = baseline - hh - hw * 0.76 + bob;
      boxes.push({ index: i, x: x + .05 * hw, y: baseline - hh, w: step, h: hh + 26,
        top: baseline - hh - hw * .76 - Math.max(19, hw * .29), chipX, chipY,
        scale: Math.min(1.42, Math.max(.66, hw / 95)), ground: baseline });
    }
    if (!reduced) gull(ctx, w, bandTop, t);
    return boxes;
  }
  function houseColor(house, phase, index) {
    if (phase === "title") return paintById(POSTER[index] ?? "dory").hex;
    if (house.wrongT > 0 && house.flash) return paintById(house.flash).hex;
    if (house.target && house.locked) return paintById(house.target).hex;
    if (house.target) return WEATHERED;
    return paintById(house.scenery).hex;
  }
  function street(ctx, x, y, width, rise, w, h, look) {
    // Carry the pavement out to both edges, following the slope of the steps.
    // The previous short slab left these houses floating above the harbour.
    // The five fronts overlap by a tenth of a house. The climb runs
    // between centres, so its horizontal extent is four 0.9-width steps.
    const slope = rise / (width * 3.6 / 4.6);
    const left = y + (x + width / 9.2) * slope;
    ctx.save();
    ctx.transform(1, -slope, 0, 1, 0, left);
    ctx.fillStyle = "#817769";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = look?.weather === "snow" ? "#dae9ed" : "#cab89d";
    ctx.fillRect(0, 0, w, 17);
    ctx.fillStyle = "#ead9b7";
    ctx.fillRect(0, 15, w, 3);
    ctx.fillStyle = "#544e4b";
    ctx.fillRect(0, 18, w, 5);
    ctx.fillStyle = look?.time === "night" ? "#222d49" : look?.time === "dusk" ? "#4d3953" : "#485558";
    ctx.fillRect(0, 23, w, h);
    ctx.fillStyle = "#dcc78a";
    for (let i = 0; i < w; i += 72) ctx.fillRect(i, 54, 35, 3);
    ctx.fillStyle = "rgba(26,42,48,.22)";
    for (let i = 0; i < w; i += 38) ctx.fillRect(i, 1, 1, 14);
    ctx.restore();
  }
  function drawHouse(ctx, x, baseline, w, h, color, variant, t, reduced, lit, drop, art, look) {
    const roofH = w * 0.46;
    const top = baseline - h;
    ctx.fillStyle = "rgba(26,42,48,0.16)";
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, baseline + 4, w * 0.42, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // The downhill half of each foundation reaches the sloped pavement.
    ctx.fillStyle = "#9a8f7e";
    ctx.beginPath();
    ctx.moveTo(x, baseline - 1);
    ctx.lineTo(x + w, baseline - 1);
    ctx.lineTo(x + w, baseline + 3);
    ctx.lineTo(x + w * .5, baseline + 4);
    ctx.lineTo(x, baseline + 4 + drop);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(x, top, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, top, w, h);
    ctx.clip();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 2;
    for (let y = top + 8; y < baseline; y += 7) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(26,42,48,0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, top + 1, w - 2, h - 2);
    if (art) {
      const left = [x - w*.06, top+2], peak = [x + w*.5, top-roofH], right = [x+w*1.06,top+2];
      art.poly([left,peak,right], art.ink);
      if (look.style === "paper") art.poly([left,peak,[peak[0],top+2]],art.navy);
      if (look.weather === "snow") art.line([left,peak,right],"#f8fcff",w*.055);
      art.line([left,right],art.cream,w*.025);
      if (look.style === "pixel") art.rect(x+w*.44, top-w*.23, w*.12, w*.12, lit ? art.gold : art.teal);
      else art.oval(x+w*.5,top-w*.165,w*.06,w*.06,lit ? art.gold : art.teal,art.cream,2);
    } else {
      ctx.fillStyle = ROOF;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.06, top + 2);
      ctx.lineTo(x + w * 0.5, top - roofH);
      ctx.lineTo(x + w * 1.06, top + 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, top - roofH + 4);
    ctx.lineTo(x + w * 0.5, top);
    ctx.stroke();
    const chimX = variant % 2 === 0 ? x + w * 0.72 : x + w * 0.22;
    ctx.fillStyle = "#5C534C";
    ctx.fillRect(chimX, top - roofH * 0.72, w * 0.1, roofH * 0.62);
    if (!reduced) smoke(ctx, chimX + w * 0.05, top - roofH * 0.78, t + variant);
    const doorLeft = variant % 2 === 0;
    const doorW = w * 0.22;
    const doorH = h * 0.38;
    const doorX = doorLeft ? x + w * 0.14 : x + w * 0.64;
    const doorY = baseline - doorH;
    ctx.fillStyle = doorLeft ? "#F3E2B8" : "#1A2A30";
    ctx.fillRect(doorX, doorY, doorW, doorH);
    ctx.fillStyle = TRIM;
    ctx.fillRect(doorX - 2, doorY - 2, doorW + 4, 3);
    ctx.fillStyle = lit ? "#F2C14E" : "#C9A15A";
    ctx.beginPath();
    ctx.arc(doorLeft ? doorX + doorW - 4 : doorX + 4, doorY + doorH * 0.55, 1.6, 0, Math.PI * 2);
    ctx.fill();
    const wins = variant === 2 ? 3 : 2;
    const winW = w * 0.16;
    const winH = h * 0.16;
    const rowY = top + h * 0.22;
    for (let i = 0; i < wins; i++) {
      const wx = x + w * (0.16 + i * (wins === 3 ? 0.28 : 0.38));
      windowPane(ctx, wx, rowY, winW, winH, lit, t, i);
    }
    if (variant !== 1) {
      const side = doorLeft ? x + w * 0.62 : x + w * 0.18;
      windowPane(ctx, side, top + h * 0.52, winW, winH * 0.92, lit, t, 2);
    } else {
      ctx.fillStyle = TRIM;
      ctx.fillRect(doorLeft ? x + w * 0.58 : x + w * 0.14, top + h * 0.5, w * 0.26, h * 0.2);
      windowPane(ctx, doorLeft ? x + w * 0.61 : x + w * 0.17, top + h * 0.53, w * 0.09, h * 0.14, lit, t, 3);
      windowPane(ctx, doorLeft ? x + w * 0.72 : x + w * 0.28, top + h * 0.53, w * 0.09, h * 0.14, lit, t, 4);
    }
    if (variant === 3) {
      ctx.fillStyle = TRIM;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, top + h * 0.12, w * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lit ? "#F6D98A" : "#9BB7C4";
      ctx.beginPath();
      ctx.arc(x + w * 0.5, top + h * 0.12, w * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
    if (variant === 4 || variant === 0) {
      ctx.fillStyle = "#3E8C45";
      ctx.fillRect(x + w * 0.08, baseline - h * 0.08, w * 0.16, h * 0.05);
      ctx.fillStyle = "#E24B3B";
      ctx.beginPath();
      ctx.arc(x + w * 0.12, baseline - h * 0.1, 2.2, 0, Math.PI * 2);
      ctx.arc(x + w * 0.18, baseline - h * 0.12, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#D7CBBA";
    ctx.fillRect(doorX - w * .07, baseline, w * .36, 5);
    ctx.fillStyle = "#f2e0ba";
    ctx.fillRect(doorX - w * .1, baseline + 5, w * .42, 4);
  }
  function windowPane(ctx, x, y, w, h, lit, t, n) {
    ctx.fillStyle = TRIM;
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = lit ? "#F8E2A0" : "#7EA4B4";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "rgba(26,42,48,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.moveTo(x, y + h / 2);
    ctx.lineTo(x + w, y + h / 2);
    ctx.stroke();
    if (!lit && Math.sin(t * 0.8 + n) > 0.2) {
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(x + 1, y + 1, w * 0.28, h * 0.22);
    }
  }
  function smoke(ctx, x, y, t) {
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.45 + i * 0.33) % 1;
      ctx.beginPath();
      ctx.arc(x + Math.sin(t + i) * 4, y - p * 28, 2 + p * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function keyHint(ctx, i, x, y) {
    ctx.save();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = TRIM;
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("QWERT"[i], x, y + 4);
    ctx.restore();
  }
  function jellybean(ctx, x, y, color, scale, number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.45);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(26,42,48,0.18)";
    ctx.beginPath();
    ctx.ellipse(2, 6, 16, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = TRIM;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.ellipse(-7, -12, 4, 9, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(.45);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(String(number), 0, 5.5);
    ctx.restore();
  }
  function gull(ctx, w, top, t) {
    ctx.strokeStyle = "rgba(26,42,48,0.55)";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    for (let i = 0; i < 2; i++) {
      const x = (t * 28 + i * 220) % (w + 80) - 40;
      const y = top + 24 + Math.sin(t * 2 + i) * 10;
      const flap = Math.sin(t * 7 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(x - 12, y);
      ctx.quadraticCurveTo(x - 6, y - 6 - flap, x, y);
      ctx.quadraticCurveTo(x + 6, y - 6 - flap, x + 12, y);
      ctx.stroke();
    }
  }
  function fogVeil(ctx, w, h, amount, t, reduced) {
    if (amount <= 0.01) return;
    const drift = reduced ? 0 : Math.sin(t * 0.3) * 20;
    const g = ctx.createLinearGradient(0, h * 0.2, 0, h);
    g.addColorStop(0, `rgba(244, 240, 234, ${amount * 0.15})`);
    g.addColorStop(0.55, `rgba(232, 236, 236, ${amount * 0.35})`);
    g.addColorStop(1, `rgba(220, 226, 226, ${amount * 0.7})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `rgba(255,255,255,${amount * 0.18})`;
    ctx.beginPath();
    ctx.ellipse(w * 0.3 + drift, h * 0.62, w * 0.4, 40, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function specksDraw(ctx, specks) {
    for (const s of specks) {
      ctx.globalAlpha = Math.max(0, s.life / s.max);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function floatersDraw(ctx, floaters) {
    ctx.font = "700 18px Fraunces, Georgia, serif";
    ctx.textAlign = "center";
    for (const f of floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.fillStyle = "#1A2A30";
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }
  function burst(specks, x, y, color) {
    for (let i = 0; i < 16; i++) {
      const a = Math.PI * 2 * i / 16 + Math.random() * 0.2;
      const sp = 40 + Math.random() * 90;
      specks.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        life: 0.55,
        max: 0.55,
        color,
        size: 2 + Math.random() * 2.5
      });
    }
  }
  function stepFx(specks, floaters, dt) {
    for (const s of specks) {
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 80 * dt;
    }
    for (let i = specks.length - 1; i >= 0; i--) if (specks[i].life <= 0) specks.splice(i, 1);
    for (const f of floaters) {
      f.life -= dt;
      f.y -= 22 * dt;
    }
    for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i].life <= 0) floaters.splice(i, 1);
  }

  // src/game/engine.ts
  var ROUND_SECONDS = 72;
  var CORRECT = ["Lovely.", "That's the one.", "Proper colour.", "They'll see that."];
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var Game = class {
    state;
    rand = mulberry32(1);
    best;
    constructor(best = 0) {
      this.best = best;
      this.state = this.fresh();
    }
    fresh() {
      return {
        phase: "title",
        houses: Array.from({ length: HOUSE_COUNT }, (_, i) => ({
          variant: i % 5,
          scenery: PAINTS[i % PAINTS.length].id,
          target: null,
          locked: false,
          flash: null,
          wrongT: 0
        })),
        palette: PAINTS.slice(0, 4).map((p) => p.id),
        street: STREETS[0],
        score: 0,
        best: this.best,
        combo: 0,
        timeLeft: ROUND_SECONDS,
        rowLeft: 13,
        rowBudget: 13,
        tour: false,
        rowsCleared: 0,
        perfectRows: 0,
        missed: 0,
        rowMistakes: 0,
        selected: null,
        banner: "Match the jellybean.",
        bannerT: 0,
        celebrate: 0,
        paused: false,
        newBest: false
      };
    }
    start(seed = Date.now(), tour = false) {
      this.rand = mulberry32(seed);
      this.best = this.state.best;
      this.state = this.fresh();
      this.state.phase = "play";
      this.state.tour = tour;
      this.state.selected = this.state.palette[0] ?? null;
      this.deal();
      this.state.selected = null;
      this.state.banner = "Pick a tin, then tap its matching house.";
      this.state.bannerT = 4;
    }
    togglePause() {
      if (this.state.phase !== "play") return;
      this.state.paused = !this.state.paused;
    }
    select(id) {
      if (this.state.phase !== "play" || this.state.paused || this.state.celebrate > 0) return;
      if (!this.state.palette.includes(id)) return;
      this.state.selected = id;
      this.state.banner = paintById(id).name + " · Tap a matching house";
      this.state.bannerT = 1.8;
    }
    paint(index) {
      const s = this.state;
      if (s.phase !== "play" || s.paused || s.celebrate > 0) return "ignore";
      const house = s.houses[index];
      if (!house || house.target === null || house.locked) return "ignore";
      if (!s.selected) {
        s.banner = "Pick a colour first.";
        s.bannerT = 0.9;
        return "need-color";
      }
      if (s.selected === house.target) {
        house.locked = true;
        house.flash = null;
        house.wrongT = 0;
        s.combo += 1;
        s.score += 100 + (s.combo - 1) * 25;
        s.banner = s.combo > 1 ? s.combo + " in a row!" : CORRECT[Math.floor(this.rand() * CORRECT.length)];
        s.bannerT = 0.85;
        if (s.houses.every((h) => h.target === null || h.locked)) {
          this.completeRow();
          return "clear";
        }
        return "ok";
      }
      house.flash = s.selected;
      house.wrongT = 0.42;
      s.combo = 0;
      s.rowMistakes += 1;
      s.banner = "Try " + paintById(house.target).name + " (" + (s.palette.indexOf(house.target) + 1) + ")";
      s.bannerT = 0.8;
      return "wrong";
    }
    tick(dt) {
      const s = this.state;
      if (s.phase !== "play" || s.paused) return;
      const step = Math.max(0, dt);
      s.bannerT = Math.max(0, s.bannerT - step);
      for (const house of s.houses) house.wrongT = Math.max(0, house.wrongT - step);
      if (!s.tour) s.timeLeft -= step;
      if (s.timeLeft <= 0) {
        s.timeLeft = 0;
        this.finish();
        return;
      }
      if (s.celebrate > 0) {
        s.celebrate -= step;
        if (s.celebrate <= 0) {
          if (s.tour && s.rowsCleared >= STREETS.length) this.finish();
          else this.deal();
        }
        return;
      }
      if (s.tour) return;
      s.rowLeft -= step;
      if (s.rowLeft <= 0) {
        s.combo = 0;
        s.banner = "The fog took that row.";
        s.bannerT = 1.2;
        s.missed += 1;
        this.deal();
      }
    }
    completeRow() {
      const s = this.state;
      const perfect = s.rowMistakes === 0;
      s.rowsCleared += 1;
      s.score += 180 + s.rowsCleared * 40;
      if (perfect) s.perfectRows++;
      const bonus = perfect && !s.tour ? Math.min(4, Math.max(0, 99 - s.timeLeft)) : 0;
      s.timeLeft += bonus;
      s.banner = perfect ? "Perfect street!" + (bonus ? " +" + Math.max(.1, Math.round(bonus * 10) / 10) + " s" : "") : "Street complete!";
      s.bannerT = 1.15;
      s.celebrate = 0.62;
    }
    finish() {
      const s = this.state;
      s.phase = "over";
      s.paused = false;
      s.celebrate = 0;
      s.newBest = !s.tour && s.score > s.best;
      if (s.newBest) s.best = s.score;
      this.best = s.best;
      s.banner = s.newBest ? "Best yet. The hill remembers." : "The harbour's gone white.";
    }
    deal() {
      const s = this.state;
      const targets = this.targetCount();
      const palette = PAINTS.slice(0, this.paletteCount()).map((p) => p.id);
      s.palette = palette;
      if (!palette.includes(s.selected)) s.selected = null;
      const order = shuffle(
        Array.from({ length: HOUSE_COUNT }, (_, i) => i),
        this.rand
      );
      const targetSet = new Set(order.slice(0, targets));
      for (let i = 0; i < HOUSE_COUNT; i++) {
        const house = s.houses[i];
        house.flash = null;
        house.wrongT = 0;
        if (targetSet.has(i)) {
          house.target = palette[Math.floor(this.rand() * palette.length)];
          house.locked = false;
        } else {
          house.target = null;
          house.locked = false;
          house.scenery = PAINTS[Math.floor(this.rand() * PAINTS.length)].id;
        }
      }
      // Every deal should ask the painter to switch tins at least once.
      const first = s.houses[order[0]].target;
      if (order.slice(0, targets).every(i => s.houses[i].target === first)) {
        s.houses[order[1]].target = palette[(palette.indexOf(first) + 1) % palette.length];
      }
      s.rowMistakes = 0;
      s.rowBudget = Math.max(6.4, 13.2 - s.rowsCleared * 0.62);
      s.rowLeft = s.rowBudget;
      s.street = STREETS[(s.rowsCleared + s.missed) % STREETS.length];
      s.celebrate = 0;
    }
    targetCount() {
      const n = this.state.rowsCleared;
      if (n < 2) return 3;
      if (n < 5) return 4;
      return 5;
    }
    paletteCount() {
      const n = this.state.rowsCleared;
      if (n < 2) return 4;
      if (n < 5) return 5;
      return 6;
    }
  };
  function shuffle(list, rand) {
    const next = list.slice();
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const a = next[i];
      next[i] = next[j];
      next[j] = a;
    }
    return next;
  }

  // src/game/mount.ts
  var BEST_KEY = "funapps-jellybean-row-best";
  var MUTE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h4l5-4v12l-5-4H4z"/><path d="M16 9.5a4 4 0 0 1 0 5"/></svg>`;
  var MUTED = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h4l5-4v12l-5-4H4z"/><path d="M17 10l4 4M21 10l-4 4"/></svg>`;
  var PAUSE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6v12M16 6v12"/></svg>`;
  function readBest() {
    try {
      const n = Number(localStorage.getItem(BEST_KEY) ?? "0");
      return Number.isFinite(n) ? n : 0;
    } catch {
      return 0;
    }
  }
  function writeBest(n) {
    try {
      localStorage.setItem(BEST_KEY, String(n));
    } catch {
    }
  }
  function mountJellybean(root2) {
    root2.replaceChildren();
    root2.className = "jb";
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const context = canvas.getContext("2d");
    if (!context) return () => {
    };
    const ctx = context;
    const top = el("header", "jb-top");
    const brand = el("div", "jb-brand");
    const kicker = el("p", "jb-kicker");
    kicker.textContent = "St. John\u2019s";
    const street2 = el("p", "jb-street");
    street2.textContent = "Jellybean Row";
    brand.append(kicker, street2);
    const stats = el("div", "jb-stats");
    const scoreStat = stat("Score");
    const timeStat = stat("Fog");
    const bestStat = stat("Best");
    const soundBtn = iconButton("Mute", MUTE);
    const pauseBtn = iconButton("Pause", PAUSE);
    const hits = el("div", "jb-houses");
    hits.setAttribute("role", "group");
    hits.setAttribute("aria-label", "Houses from left to right");
    const houseButtons = Array.from({length:HOUSE_COUNT}, (_, i) => {
      const btn = el("button", "jb-house");
      btn.type = "button";
      btn.addEventListener("click", () => { sfx.unlock(); onPaint(i, boxes[i]); });
      hits.append(btn);
      return btn;
    });
    stats.append(scoreStat.box, timeStat.box, bestStat.box, soundBtn, pauseBtn);
    top.append(brand, stats);
    const banner = el("p", "jb-banner");
    banner.setAttribute("aria-live", "polite");
    banner.hidden = true;
    const title = card();
    const h1 = document.createElement("h1");
    h1.textContent = "Jellybean Row";
    const lede = el("p", "jb-lede");
    lede.textContent = "Paint your way up the hills of St. John’s, Newfoundland.";
    const help = el("p", "jb-help");
    help.textContent = "Pick a paint tin, then tap the house with the matching jellybean. Match by colour or number. A perfect street earns up to 4 extra seconds.";
    const go = document.createElement("button");
    go.className = "jb-go";
    go.type = "button";
    go.textContent = "Paint the row · 72 s";
    const tour = el("button", "jb-go jb-tour");
    tour.type = "button";
    tour.textContent = "Tour 10 streets · No timer";
    const keys = el("p", "jb-keys");
    keys.textContent = "Keys 1\u20136 pick a colour. Q W E R T paint the houses, left to right. P pauses and M mutes.";
    const arcade = document.createElement("a");
    arcade.className = "jb-arcade";
    arcade.href = "https://funapps.ca/";
    arcade.textContent = "FunApps arcade";
    const bestLine = el("p", "jb-help");
    title.append(h1, lede, help, go, tour, keys, bestLine, arcade);
    const over = card();
    over.hidden = true;
    const h2 = document.createElement("h2");
    h2.textContent = "Fogged in";
    const overLede = el("p", "jb-lede");
    const again = document.createElement("button");
    again.className = "jb-go";
    again.type = "button";
    again.textContent = "Paint again";
    const overScore = el("div", "jb-scoreline");
    const overBest = el("div", "jb-scoreline");
    const overArcade = arcade.cloneNode(true);
    const menu = el("button", "jb-go jb-tour");
    menu.type = "button";
    menu.textContent = "Change mode";
    over.append(h2, overLede, overScore, overBest, again, menu, overArcade);
    const pauseCard = el("div", "jb-pause");
    pauseCard.hidden = true;
    const pauseCopy = document.createElement("p");
    pauseCopy.textContent = "Fog\u2019s holding.";
    const resume = document.createElement("button");
    resume.className = "jb-go";
    resume.type = "button";
    resume.textContent = "Keep painting";
    const quit = menu.cloneNode(true);
    quit.textContent = "End round";
    pauseCard.append(pauseCopy, resume, quit);
    const roadName = el("div", "jb-sign");
    roadName.setAttribute("aria-hidden","true");
    const rowbar = el("div", "jb-rowbar");
    const rowfill = document.createElement("span");
    const rowSeconds = el("strong", "jb-row-time");
    rowbar.append(rowfill, rowSeconds);
    rowbar.hidden = true;
    const pots = el("div", "jb-pots");
    pots.hidden = true;
    root2.append(canvas, top, banner, title, over, pauseCard, rowbar, pots, hits, roadName);
    const game = new Game(readBest());
    window.__jellybean = game;
    const sfx = new Sfx();
    const specks = [];
    const floaters = [];
    let boxes = [];
    let last = performance.now();
    let raf = 0;
    let warnedSecond = 99;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = window.matchMedia("(pointer:coarse)").matches;
    let lastScreen, lastHouses, lastPositions, lastSummary;
    function put(node, value) {
      const copy = String(value);
      if (node.textContent !== copy) node.textContent = copy;
    }
    let paletteKey = "";
    const houseKeys = ["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT"];
    function sync() {
      const s = game.state;
      const playing = s.phase === "play";
      const screen = s.phase + (s.paused ? "-paused" : "");
      put(scoreStat.value, s.score);
      put(timeStat.box.firstChild, s.tour ? "Street" : "Fog");
      put(timeStat.value, s.tour ? Math.min(STREETS.length, s.rowsCleared + (s.celebrate ? 0 : 1)) + "/" + STREETS.length : Math.ceil(s.timeLeft) + "s");
      put(bestStat.box.firstChild, playing ? "Cleared" : "Best");
      put(bestStat.value, playing ? s.rowsCleared : s.best);
      put(street2, s.phase === "title" ? "Jellybean Row" : s.street);
      if (playing) put(roadName, s.street);
      if (screen !== lastScreen) {
        title.hidden = s.phase !== "title";
        roadName.hidden = !playing || s.paused;
        over.hidden = s.phase !== "over";
        pots.hidden = !playing;
        pots.inert = s.paused;
        hits.hidden = !playing || s.paused;
        rowbar.hidden = !playing || s.tour;
        pauseBtn.hidden = !playing || s.paused;
        pauseCard.hidden = !s.paused;
        bestLine.hidden = !s.best;
        bestLine.textContent = "Best timed score on this browser · " + s.best;
        if (s.paused && document.hasFocus()) resume.focus({preventScroll:true});
        else if (s.phase === "over") again.focus({preventScroll:true});
        else if (s.phase === "title" && lastScreen) go.focus({preventScroll:true});
        else if (lastScreen === "play-paused") pauseBtn.focus({preventScroll:true});
        lastScreen = screen;
      }
      if (playing && !s.paused) {
        banner.hidden = false;
        const left = s.houses.filter(h => h.target && !h.locked).length;
        put(banner, s.bannerT > 0 ? s.banner : left + (left === 1 ? " house left" : " houses left") +
          (s.combo > 1 ? " · " + s.combo + " in a row" : ""));
        const ratio = Math.max(0, s.rowLeft / s.rowBudget);
        if (!s.tour) {
          put(rowSeconds, "Street · " + Math.ceil(s.rowLeft) + " s");
          rowfill.style.transform = `scaleX(${ratio})`;
          rowbar.classList.toggle("warn", ratio < 0.28);
        }
        const key = s.houses.map(h => h.locked ? "-" : h.target).join(",");
        if (key !== lastHouses) {
          lastHouses = key;
          houseButtons.forEach((btn, i) => {
            const house = s.houses[i];
            btn.hidden = !house.target || house.locked;
            if (!btn.hidden) {
              btn.setAttribute("aria-label", "House " + (i + 1) + ", " + paintById(house.target).name + ", tin " + (s.palette.indexOf(house.target) + 1));
              btn.setAttribute("aria-keyshortcuts", "QWERT"[i]);
            }
          });
        }
      } else banner.hidden = true;
      if (s.phase === "over" && lastSummary !== s) {
        lastSummary = s;
        const done = s.rowsCleared + (s.rowsCleared === 1 ? " street" : " streets");
        h2.textContent = s.tour ? "Tour complete!" : s.newBest ? "Best yet" : "Fogged in";
        overLede.textContent = done + " painted · " + s.perfectRows + " perfect" + (s.tour ? "" : " · " + s.missed + " lost to fog");
        again.textContent = s.tour ? "Tour again" : "Paint again";
        fillScore(overScore, "Score", s.score);
        fillScore(overBest, "Best timed score", s.best);
        overBest.hidden = s.tour;
      }
      const key = s.palette.join(",");
      if (key !== paletteKey) {
        paletteKey = key;
        buildPots();
      } else if (pots.dataset.selected !== (s.selected ?? "")) markPots();
    }
    function buildPots() {
      const focused = pots.contains(document.activeElement) && document.activeElement.dataset.paint;
      pots.replaceChildren();
      pots.style.setProperty("--tins", game.state.palette.length);
      pots.dataset.count = game.state.palette.length;
      game.state.palette.forEach((id, i) => {
        const paint = paintById(id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "jb-pot";
        btn.dataset.paint = id;
        btn.style.setProperty("--paint", paint.hex);
        btn.setAttribute("aria-keyshortcuts", String(i+1));
        const label = document.createElement("span");
        label.textContent = paint.name;
        const hint = document.createElement("small");
        hint.textContent = String(i + 1);
        btn.append(hint, label);
        btn.addEventListener("click", (event) => {
          event.preventDefault();
          sfx.unlock();
          game.select(id);
          sync();
        });
        pots.append(btn);
      });
      markPots();
      if (focused) pots.querySelector('[data-paint="' + focused + '"]')?.focus({preventScroll:true});
    }
    function markPots() {
      const selected = game.state.selected;
      pots.dataset.selected = selected ?? "";
      for (const btn of pots.querySelectorAll(".jb-pot")) {
        btn.classList.toggle("on", btn.dataset.paint === selected);
        btn.setAttribute("aria-pressed", String(btn.dataset.paint === selected));
      }
    }
    function begin(tourMode = false) {
      sfx.unlock();
      warnedSecond = 99;
      game.start(Date.now(), tourMode);
      specks.length = floaters.length = 0;
      last = performance.now();
      sync();
      paintCanvas();
      pots.firstElementChild.focus({preventScroll:true});
    }
    function onPaint(index, box) {
      const before = game.state.score;
      const result = game.paint(index);
      if (result === "ok" || result === "clear") {
        sfx.ok();
        if (result === "clear") sfx.row();
        const house = game.state.houses[index];
        const color = house?.target ? paintById(house.target).hex : "#E6A01D";
        if (box && !reduced) {
          burst(specks, box.x + box.w / 2, box.y + box.h * 0.4, color);
          floaters.push({
            x: box.chipX,
            y: box.y,
            text: `+${game.state.score - before}`,
            life: 0.8,
            max: 0.8
          });
        }
      } else if (result === "wrong") {
        sfx.bad();
      }
      sync();
    }
    go.addEventListener("click", (event) => {
      event.preventDefault();
      begin();
    });
    tour.addEventListener("click", () => begin(true));
    again.addEventListener("click", () => begin(game.state.tour));
    menu.addEventListener("click", () => { game.state = game.fresh(); sync(); });
    quit.addEventListener("click", () => { game.state = game.fresh(); sync(); });
    function togglePause() {
      last = performance.now();
      game.togglePause();
      sync();
    }
    resume.addEventListener("click", () => { sfx.unlock(); togglePause(); });
    pauseBtn.addEventListener("click", togglePause);
    function toggleSound() {
      sfx.unlock();
      sfx.setMuted(!sfx.muted);
      soundBtn.innerHTML = sfx.muted ? MUTED : MUTE;
      soundBtn.setAttribute("aria-label", sfx.muted ? "Unmute" : "Mute");
    }
    soundBtn.addEventListener("click", toggleSound);
    function onKey(event) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      if (event.code === "KeyM") { toggleSound(); return; }
      if (game.state.phase !== "play") return;
      if (event.code === "Escape" || event.code === "KeyP") {
        event.preventDefault();
        togglePause();
        return;
      }
      if (game.state.paused) return;
      const digit = Number(event.key);
      if (digit >= 1 && digit <= game.state.palette.length) {
        sfx.unlock();
        const id = game.state.palette[digit - 1];
        if (id) game.select(id);
        sync();
        return;
      }
      const hi = houseKeys.indexOf(event.code);
      if (hi >= 0 && game.state.phase === "play") {
        event.preventDefault();
        sfx.unlock();
        onPaint(hi, boxes[hi]);
      }
    }
    function frame(now) {
      const dt = Math.max(0, (now - last) / 1e3);
      last = now;
      const prevPhase = game.state.phase;
      const prev = Math.ceil(game.state.timeLeft);
      if (!loading) game.tick(dt);
      if (prevPhase !== "over" && game.state.phase === "over") {
        sfx.horn();
        if (game.state.newBest) writeBest(game.state.best);
      }
      if (game.state.phase === "play" && !game.state.paused) {
        const sec = Math.ceil(game.state.timeLeft);
        if (sec <= 5 && sec > 0 && sec < warnedSecond && prev !== sec) {
          warnedSecond = sec;
          sfx.tick();
        }
        if (sec > 5) warnedSecond = 99;
      }
      stepFx(specks, floaters, dt);
      sync();
      paintCanvas();
      raf = requestAnimationFrame(frame);
    }
    function pauseIfPlaying() {
      if (game.state.phase === "play" && !game.state.paused) togglePause();
    }
    const onVis = () => {
      if (document.visibilityState === "visible") sfx.resume();
      else pauseIfPlaying();
    };
    let model, flatMix, loading = false;
    function flatView() {
      model?.dispose();
      model = null;
      flatMix = null;
      root2.classList.remove("jb-miniature","jb-mixed");
      lastPositions = null;
    }
    window.funappsViews?.register(async (alternate,view,look) => {
      loading = true;
      try {
        const tools = look ? await import("/arcade/studio.mjs") : null;
        if (!alternate) {
          const stage = flatMix?.stage;
          flatView();
          if (look) {
            flatMix = {look, stage: stage || tools.createStudio()};
            root2.classList.add("jb-mixed");
          }
        } else if (view === "hillside") {
          const scene = await import("./studio.mjs");
          flatView();
          model = scene.paintedStreet(ctx,look);
        } else {
          // Keep the WebGL context, current paint stroke and camera in place
          // when only the artistic treatment of the miniature changes.
          if (!model?.setLook) {
            const scene = await import("./miniature.mjs");
            flatView();
            model = scene.miniature(canvas, () => {
              flatView();
              window.funappsViews?.fallback();
            });
          }
          const coast = look ? await import("/arcade/coast.mjs") : null;
          model.setLook(look,tools,look && coast.palettes[look.time][look.style]);
        }
        root2.classList.toggle("jb-miniature", alternate);
        lastPositions = null;
        paintCanvas();
      } catch(error) {
        flatView();
        paintCanvas();
        throw error;
      } finally {
        last = performance.now();
        loading = false;
      }
    }, {
      playing: () => game.state.phase === "play" && !game.state.paused,
      resume: () => { if (game.state.paused) togglePause(); }
    });
    // Keep paint colours, fog, keyboard hints and high-resolution numbered
    // targets identical in Studio and the miniature, even on a pixel canvas.
    function alternateStreet(w,h,state,t,insets) {
      ctx.clearRect(0,0,w,h);
      const palette = state.houses.map((house,i) => houseColor(house,state.phase,i));
      const markers = model.draw(w,h,state,reduced ? 0 : t,insets,palette,reduced);
      const fog = state.tour || state.phase === "title" ? 0 :
        state.phase === "over" ? .68 : .38 * (1 - Math.min(1,state.timeLeft / ROUND_SECONDS));
      fogVeil(ctx,w,h,fog,t,reduced);
      if (state.phase === "play") markers.forEach(({chipX,chipY,scale,ground},i) => {
        const house = state.houses[i];
        if (house.locked || !house.target) return;
        const bob = reduced ? 0 : Math.sin(t*2.9+i)*1.8;
        const number = state.palette.indexOf(house.target)+1;
        jellybean(ctx,chipX,chipY+bob,paintById(house.target).hex,scale,number);
        if (!insets.touch) keyHint(ctx,i,chipX,ground+10);
      });
      specksDraw(ctx,specks);
      floatersDraw(ctx,floaters);
      return markers;
    }
    function paintCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = root2.clientWidth;
      const cssH = root2.clientHeight;
      const bw = Math.max(1, Math.floor(cssW * dpr));
      const bh = Math.max(1, Math.floor(cssH * dpr));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const topH = top.getBoundingClientRect().height;
      const bottomH = pots.hidden ? 18 : pots.getBoundingClientRect().height + 12;
      const potHeight = (bottomH - 12) + "px";
      if (root2.style.getPropertyValue("--pot-h") !== potHeight) root2.style.setProperty("--pot-h", potHeight);
      const card = game.state.phase === "title" ? title : over;
      const inset = { top: topH, bottom: bottomH, touch, card: card.offsetHeight + 14,
        side: model && (cssW >= 660 || cssW >= 530 && cssH <= 410) ? card.offsetWidth + (cssH > 410 ? 24 : 8) : 0 };
      boxes = model ? alternateStreet(cssW,cssH,game.state,performance.now()/1e3,inset) : drawStreet(
        ctx,
        cssW,
        cssH,
        game.state,
        performance.now() / 1e3,
        inset,
        specks,
        floaters,
        reduced,
        flatMix
      );
      const bounds = [cssW,cssH,topH,bottomH,game.state.tour].join(",");
      if (!hits.hidden && lastPositions !== bounds) {
        lastPositions = bounds;
        roadName.style.top = Math.round(boxes[4].y + boxes[4].h + (model && !touch ? 17 : 4)) + "px";
        boxes.forEach((box,i) => {
          Object.assign(houseButtons[i].style, {
            left:box.x + "px", top:box.top + "px", width:box.w + "px",
            height:(box.y + box.h - box.top) + "px"
          });
        });
      }
    }
    window.addEventListener("blur", pauseIfPlaying);
    document.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVis);
    sync();
    raf = requestAnimationFrame(frame);
    return () => {
      flatView();
      cancelAnimationFrame(raf);
      window.removeEventListener("blur", pauseIfPlaying);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVis);
      const slot = window;
      if (slot.__jellybean === game) delete slot.__jellybean;
    };
  }
  function el(tag, className) {
    const node = document.createElement(tag);
    node.className = className;
    return node;
  }
  function stat(label) {
    const box = el("div", "jb-stat");
    const span = document.createElement("span");
    span.textContent = label;
    const value = document.createElement("strong");
    value.textContent = "0";
    box.append(span, value);
    return { box, value };
  }
  function iconButton(label, svg) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "jb-icon";
    btn.setAttribute("aria-label", label);
    btn.innerHTML = svg;
    return btn;
  }
  function card() {
    const node = el("section", "jb-card");
    return node;
  }
  function fillScore(node, label, n) {
    node.replaceChildren();
    const a = document.createElement("div");
    const s = document.createElement("span");
    s.textContent = label;
    const strong = document.createElement("strong");
    strong.textContent = String(n);
    a.append(s, strong);
    node.append(a);
  }

  // src/game/standalone.ts
  var root = document.querySelector("#app");
  if (root) mountJellybean(root);
})();
