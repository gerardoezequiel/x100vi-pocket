/* Sun for a place and a day, no network. Position maths follows SunCalc (BSD-2-Clause, (c) 2026 Volodymyr Agafonkin),
 * by way of the user's own Derive project (src/lib/sun-position.ts). Times are found by bisection. */
(function (root) {
  'use strict';
  var R = Math.PI / 180, DAY = 86400000;
  function pos(ms, lat, lon) { // degrees; azimuth is a compass bearing, 0 = north
    var d = ms / DAY - 0.5 + 2440588 - 2451545;
    var M = R * (357.5291 + 0.98560028 * d);
    var L = M + R * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + R * 102.9372 + Math.PI;
    var e = R * 23.4397, dec = Math.asin(Math.sin(L) * Math.sin(e)), ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
    var H = R * (280.16 + 360.9856235 * d) + R * lon - ra, p = R * lat;
    var alt = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H));
    var az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(p) - Math.tan(dec) * Math.cos(p));
    return { alt: alt / R, az: ((az / R + 180) % 360 + 360) % 360 };
  }
  function cross(a, b, deg, lat, lon) { // the moment between a and b when the sun passes deg, or null
    var up = pos(b, lat, lon).alt > pos(a, lat, lon).alt;
    if ((pos(a, lat, lon).alt - deg) * (pos(b, lat, lon).alt - deg) > 0) return null;
    while (b - a > 1000) { var m = (a + b) / 2; if ((pos(m, lat, lon).alt > deg) === up) b = m; else a = m; }
    return Math.round((a + b) / 2);
  }
  function day(ms, lat, lon) { // ms = any moment of the day wanted
    var noon = Math.floor(ms / DAY) * DAY + DAY / 2 - lon / 360 * DAY, h = DAY / 2, i, best = noon, k;
    for (i = -40; i <= 40; i++) { k = noon + i * 60000; if (pos(k, lat, lon).alt > pos(best, lat, lon).alt) best = k; }
    var am = function (x) { return cross(best - h, best, x, lat, lon); }, pm = function (x) { return cross(best, best + h, x, lat, lon); };
    return { blueStart: am(-6), sunrise: am(-0.833), goldenEnd: am(6), noon: best, noonAlt: pos(best, lat, lon).alt,
      goldenStart: pm(6), sunset: pm(-0.833), blueEnd: pm(-6) };
  }
  function clock(ms) { // the phone's own clock (Morocco is on GMT since 20 Sep 2026, the same as London in winter)
    if (ms == null) return '';
    var d = new Date(ms); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function left(ms) { var m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? m + '\u00a0min' : Math.floor(m / 60) + '\u00a0h ' + ('0' + m % 60).slice(-2) + '\u00a0min'; }
  var DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  function dir(deg) { return DIRS[Math.round(((deg % 360) + 360) % 360 / 45) % 8]; }
  // What the light does now and next: { now, line }. Low light = sun under 6 degrees, dusk = 6 degrees below the horizon.
  function next(ms, lat, lon) {
    var t = day(ms, lat, lon), az = dir(pos(ms, lat, lon).az);
    if (ms < t.blueStart) return { now: 'Night', line: 'Sunrise in ' + left(t.sunrise - ms) + ' (' + clock(t.sunrise) + ').' };
    if (ms < t.sunrise) return { now: 'Dawn', line: 'Sunrise in ' + left(t.sunrise - ms) + ' (' + clock(t.sunrise) + ').' };
    if (ms < t.goldenEnd) return { now: 'Golden light', line: 'Low sun from the ' + az + ' until ' + clock(t.goldenEnd) + ' (' + left(t.goldenEnd - ms) + ').' };
    if (ms < t.goldenStart) return { now: 'Day', line: 'Golden light in ' + left(t.goldenStart - ms) + ' (' + clock(t.goldenStart) + ' to ' + clock(t.sunset) + ').' };
    if (ms < t.sunset) return { now: 'Golden light', line: 'Low sun from the ' + az + '. Sunset in ' + left(t.sunset - ms) + ' (' + clock(t.sunset) + ').' };
    if (ms < t.blueEnd) return { now: 'Blue hour', line: 'Dark in ' + left(t.blueEnd - ms) + ' (' + clock(t.blueEnd) + ').' };
    return { now: 'Night', line: 'Sunrise tomorrow at ' + clock(day(ms + DAY, lat, lon).sunrise) + '.' };
  }
  root.PocketSun = { pos: pos, day: day, next: next, clock: clock, dir: dir };
})(typeof window === 'undefined' ? globalThis : window);
