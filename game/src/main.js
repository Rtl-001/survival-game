// Wickwild loop: GATHER driftwood, flint and berries by day ->
// CRAFT hearth, bramble walls, a flint hatchet and a rain hood ->
// FEED the beacon: every log either burns for light or builds a wall ->
// SURVIVE three nights of moths and shellbacks that hunt the light ->
// dawn after the third night wins the game.
(() => {
  const canvas = document.getElementById('game'), context = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const rawSeed = Number(params.get('seed') ?? 7);
  const seed = Number.isFinite(rawSeed) ? rawSeed >>> 0 : 7;
  const shot = params.get('shot');
  let state = shot ? WW.stageShot(shot, seed) : WW.createWorld(seed);
  const restart = () => { const muted = state.muted; state = WW.createWorld(seed); state.mode = 'play'; state.muted = muted; };
  const input = WW.createInput(canvas, () => state, restart);
  // A read-only state handle plus the ordinary step/render hooks support reproducible QA.
  window.Wickwild = { get state() { return state; }, render: () => WW.render(context, state), restart };
  canvas.width = 768; canvas.height = 480;
  WW.render(context, state);
  document.getElementById('status').textContent = 'Wickwild. Enter to start. WASD move, E gather, 1 to 4 craft, click strike, Q eat, F fuel, C cook. Survive three nights.';
  document.documentElement.dataset.ready = 'true';
  if (shot) return;
  let last = 0, accumulator = 0, previousMode = state.mode;
  function frame(now) {
    const dt = last ? Math.min(.08, (now - last) / 1000) : 0; last = now;
    accumulator += dt;
    while (accumulator >= 1 / 60) {
      WW.step(state, 1 / 60, input.read(state)); accumulator -= 1 / 60;
    }
    WW.render(context, state);
    if (state.mode !== previousMode) {
      document.getElementById('status').textContent = state.mode === 'dead' ? 'The keeper died. Enter to restart.' : state.mode === 'won' ? 'Three nights survived. Enter to restart.' : state.mode === 'play' ? 'The keeper is awake.' : 'Game paused. Press H or Escape to return.';
      previousMode = state.mode;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
