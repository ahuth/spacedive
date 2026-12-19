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

## World

Earth imagery, ocean and lake masks, and global elevation data share a spherical coordinate system. The terrain mesh stays anchored to a 64 m grid in the compressed game world. Each flight starts with a fresh local projection. The distances, mountain heights and speed profile are scaled for play. Major landforms follow the map. Local ridges, vegetation, waves and clouds are synthesized. Individual buildings and streets are outside the map's resolution.

## Development

Use Node.js with npm. Run `npm ci` to install dependencies, `npm test` for the simulation and geography tests and `npm run build` to regenerate the standalone HTML.

The [map credits](assets/CREDITS.txt) and the licenses for Three.js, Orbitron, Space Grotesk and Space Mono are embedded in the HTML. The bundled elevation grid is a gzip-compressed array of 8192 × 4096 bytes in south-to-north rows. No network requests are needed for map tiles.
