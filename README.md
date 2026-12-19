# Spacedive

Open [index.html](index.html) in a WebGL 2 browser. Everything is embedded, so it works offline. Each new flight, including a restart with R, begins above a random point on the globe. The coordinates below the flight phase track your current position. The astronaut drifts in orbit until you click, tap, or use a flight control. The first interaction starts the music.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Turn | A / D or left / right arrows | Drag left / right |
| Extend your glide | W or up arrow | Push up |
| Brake and fly backward | S or down arrow | Pull down |
| Dive straight down | Hold Shift | Hold Dive |
| Deploy or repack | Space | Tap Parachute or Repack |
| Mute music and wind | M | Tap the waveform |
| Pause or resume | Esc or P | Pause or Resume |
| Restart | R, or Enter after landing | Dive again or Restart flight from pause |

## Flight tips

- Hold a turn for two seconds to reverse course or four seconds for a full circle. Release to hold the new heading. Combine a turn with forward glide to cover more ground.
- Hold W from the start to intercept the Moon in about ten seconds. Watch the countdown and bank away or dive to dodge. Coasting past it gives you a close flyby.
- Hold Shift for a nearly vertical, roughly 30-second descent. Release it to resume gliding in your chosen direction.
- Deploying in orbit has no effect on speed. The canopy starts filling below 34.5 km. Release Dive and deploy when the landing prompt appears for a softer landing.

The orbital view uses Earth imagery. The Moon's size and path, flight speeds and distances are compressed for play. The coordinates refer to the orbital map. The terrain below the clouds is fictional and generated along your route, with river valleys, mountains, snowfields, dry country and coastlines. The compass shows your heading in degrees. Your landing summary measures horizontal distance from your starting point.

## Development

Use Node.js with npm. Run `npm ci` to install dependencies, `npm test` for the flight simulation tests and `npm run build` to regenerate the standalone HTML after editing the source in `src/`.

The [texture credits](assets/CREDITS.txt) and the licenses for Three.js, Orbitron, Space Grotesk and Space Mono are also embedded in the HTML.
