(() => {
  let context;
  WW.sound = function sound(kind, muted) {
    if (muted) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      context ||= new Audio();
      if (context.state === 'suspended') context.resume();
      const notes = { gather: [460, 740], hit: [160, 65], build: [270, 540], eat: [560, 890], hurt: [110, 45], fuel: [180, 390], dawn: [520, 1040] };
      const [a, b] = notes[kind] || notes.gather;
      const o = context.createOscillator(), g = context.createGain();
      o.type = kind === 'hurt' || kind === 'hit' ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(a, context.currentTime);
      o.frequency.exponentialRampToValueAtTime(b, context.currentTime + .12);
      g.gain.setValueAtTime(.055, context.currentTime);
      g.gain.exponentialRampToValueAtTime(.001, context.currentTime + .19);
      o.connect(g); g.connect(context.destination); o.start(); o.stop(context.currentTime + .2);
    } catch { /* Silent play remains available when browser audio is disabled. */ }
  };
})();
