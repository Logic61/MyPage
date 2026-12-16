const radians = Math.PI / 180;
const sin = (degrees: number) => Math.sin(degrees * radians);

/**
 * Geocentric elongation in turns. The date stays real when a visitor moves
 * the sun. The short lunar series is from Astronomical Almanac D22, the
 * solar longitude from USNO "Computing Approximate Solar Coordinates".
 */
export function lunarPhase(date = new Date()) {
  const d = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86_400_000;
  const t = d / 36525;
  const g = 357.529 + .98560028 * d;
  const sun = 280.459 + .98564736 * d + 1.915 * sin(g) + .020 * sin(2 * g);
  const moon = 218.32 + 481267.881 * t
    + 6.29 * sin(135 + 477198.87 * t) - 1.27 * sin(259.3 - 413335.36 * t)
    + .66 * sin(235.7 + 890534.22 * t) + .21 * sin(269.9 + 954397.74 * t)
    - .19 * sin(357.5 + 35999.05 * t) - .11 * sin(186.5 + 966404.03 * t);
  const phase = (moon - sun) / 360;
  return phase - Math.floor(phase);
}

const wrap = (hour: number) => hour - 24 * Math.floor(hour / 24);
function rise(x: number, low: number, high: number) {
  const t = Math.max(0, Math.min(1, (x - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

/** A scenic solar arc. The valley faces east and the foot of the sky is hidden behind the peaks. */
export function lightAt(hour: number) {
  const h = wrap(hour);
  const night = 1 - rise(h, 4.85, 7.6) + rise(h, 16.8, 19.55);
  const dawn = rise(h, 4.6, 6.4) * (1 - rise(h, 6.4, 9.3));
  const dusk = rise(h, 15, 17.9) * (1 - rise(h, 17.9, 19.75));
  const sweep = rise(h, 6.35, 18);
  const azimuth = -.21 + 2.57 * sweep;
  const altitude = .37 + .57 * Math.sin(Math.PI * sweep);
  // Keep the moon in the tea pavilion's opening. Its phase tracks the
  // moon outside, while its elevation and angular size are composed for the site.
  const arc = Math.sin((h - 22) * Math.PI / 12);
  const moonAzimuth = -.11 + .155 * arc;
  const moonAltitude = .345 + .037 * arc;
  return { hour: h, night, dawn, dusk, azimuth, altitude, moonAzimuth, moonAltitude };
}

/** Smooth over midnight via the shorter arc. Reading and reduced motion do not drive a second timer. */
export function createCourtClock() {
  let preset: number | null = null;
  let hour = NaN, origin = NaN, elapsed = 0;
  return {
    setHour(value: number | null) {
      preset = value !== null && Number.isFinite(value) ? wrap(value) : null;
      origin = hour;
      elapsed = 0;
    },
    advance(delta: number, reduced: boolean, date: Date) {
      const target = preset ?? date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
      elapsed += Math.max(0, delta);
      if (!Number.isFinite(origin) || reduced || elapsed >= 1.5) {
        hour = target;
        origin = target;
        elapsed = 1.5;
      } else {
        const span = wrap(target - origin + 12) - 12;
        hour = wrap(origin + span * rise(elapsed, 0, 1.5));
      }
      return hour;
    },
  };
}
