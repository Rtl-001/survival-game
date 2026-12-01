(() => {
  WW.daynight = function daynight(s) {
    const phase = s.time % WW.CYCLE / WW.CYCLE;
    const day = Math.floor(s.time / WW.CYCLE) + 1;
    const night = phase > WW.TUNE.day.night || phase <= WW.TUNE.day.dawn;
    const darkness = phase < .14 ? WW.clamp((.14 - phase) / .08, 0, 1) : WW.clamp((phase - .43) / .23, 0, 1);
    const weather = s.weatherOverride || (day % 2 === 0 ? 'fog' : phase > .46 && phase < .81 ? 'rain' : 'clear');
    return { phase, day, night, darkness, weather, label: phase < .14 ? 'DAWN' : phase < WW.TUNE.day.dusk ? 'DAYLIGHT' : phase < WW.TUNE.day.night ? 'DUSK' : 'NIGHT' };
  };
  WW.lightRadius = (fire, s) => {
    if (fire.hp <= 0 || fire.fuel <= 0 || !('fuel' in fire)) return 0;
    const t = WW.TUNE.light, weather = WW.daynight(s).weather;
    const weatherScale = weather === 'fog' ? t.fog : weather === 'rain' && !fire.hood ? t.rain : 1;
    return (fire.kind === 'beacon' ? t.beacon : t.hearth) * (t.minimum + Math.min(fire.fuel / t.fullAt, 1) * (1 - t.minimum)) * weatherScale;
  };
  WW.inLight = (s, p) => s.buildings.some(b => WW.distance(b, p) < WW.lightRadius(b, s));
})();
