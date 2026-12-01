(() => {
  WW.daynight = function daynight(s) {
    const phase = s.time % WW.CYCLE / WW.CYCLE;
    const day = Math.floor(s.time / WW.CYCLE) + 1;
    const night = phase > WW.TUNE.day.night || phase <= WW.TUNE.day.dawn;
    const darkness = phase < .14 ? WW.clamp((.14 - phase) / .08, 0, 1) : WW.clamp((phase - .43) / .23, 0, 1);
    const stormNight = (day === WW.TUNE.storm.startNight && phase > WW.TUNE.day.night) ||
      (day === WW.TUNE.storm.startNight + 1 && phase <= WW.TUNE.day.dawn);
    const storm = stormNight && s.weatherOverride !== 'clear';
    const weather = s.weatherOverride || (storm ? 'rain' : day % 2 === 0 ? 'fog' : phase > .46 && phase < .81 ? 'rain' : 'clear');
    return { phase, day, night, darkness, weather, storm, label: phase < .14 ? 'DAWN' : phase < WW.TUNE.day.dusk ? 'DAYLIGHT' : phase < WW.TUNE.day.night ? 'DUSK' : 'NIGHT' };
  };
  WW.lightRadius = (fire, s) => {
    if (fire.hp <= 0 || fire.fuel <= 0 || !('fuel' in fire)) return 0;
    const t = WW.TUNE.light, d = WW.daynight(s);
    const weather = d.weather;
    const weatherScale = weather === 'fog' ? t.fog : weather === 'rain' && !fire.hood ? t.rain : 1;
    const stormScale = d.storm && !fire.hood ? WW.TUNE.storm.exposedLightScale : 1;
    return (fire.kind === 'beacon' ? t.beacon : t.hearth) * (t.minimum + Math.min(fire.fuel / t.fullAt, 1) * (1 - t.minimum)) * weatherScale * stormScale;
  };
  WW.inLight = (s, p) => s.buildings.some(b => WW.distance(b, p) < WW.lightRadius(b, s));
})();
