(() => {
  WW.daynight = function daynight(s) {
    const phase = s.time % WW.CYCLE / WW.CYCLE;
    const day = Math.floor(s.time / WW.CYCLE) + 1;
    const night = phase > .59 || phase < .07;
    const darkness = phase < .14 ? WW.clamp((.14 - phase) / .08, 0, 1) : WW.clamp((phase - .43) / .23, 0, 1);
    const weather = s.weatherOverride || (day % 2 === 0 ? 'fog' : phase > .46 && phase < .81 ? 'rain' : 'clear');
    return { phase, day, night, darkness, weather, label: phase < .14 ? 'DAWN' : phase < .43 ? 'DAYLIGHT' : phase < .59 ? 'DUSK' : 'NIGHT' };
  };
  WW.lightRadius = (fire, s) => fire.hp > 0 && fire.fuel > 0 ? (fire.kind === 'beacon' ? 142 : 113) * (.62 + Math.min(fire.fuel / 35, 1) * .38) * (WW.daynight(s).weather === 'rain' && !fire.hood ? .8 : 1) : 0;
  WW.inLight = (s, p) => s.buildings.some(b => WW.distance(b, p) < WW.lightRadius(b, s));
})();
