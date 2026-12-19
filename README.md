# Spacedive

Open [index.html](index.html) in a WebGL 2 browser. The game works offline. You start above a random point on Earth. Click, tap or use a flight control to start the descent and music.

## Flying

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Turn | A / D or left / right arrows | Drag the stick left or right |
| Extend your glide | W or up arrow | Push up |
| Brake or fly backward | S or down arrow | Pull down |
| Dive | Hold Shift and steer with WASD | Hold Dive and use the stick |
| Mark a destination above 30 km | Click Earth | Tap Earth |
| Follow a marker | Hold W | Push up |
| Clear the marker | X, or click the sky in orbit | Tap the sky in orbit |
| Deploy or repack | Space | Tap Parachute or Repack |
| Look around under canopy | Drag the view | Swipe the view |
| Center the view | C or double-click | Double-tap |
| Change pilot | H or use the pause menu | Use the pause menu |
| Mute music and wind | M | Tap the waveform |
| Pause or resume | Esc or P | Pause or Resume |
| Restart | R, or Enter after landing | Dive again or Restart flight from pause |

- A full turn takes four seconds. Release to keep the new heading.
- Shift alone settles into a vertical dive lasting roughly 30 seconds. Lean forward to travel while diving. Release Shift to spread out and glide farther.
- Click a visible feature in orbit to mark it. The diamond shows horizontal distance. Hold W to steer toward the marker. Manual turns override the assist. A long dive or a late turn can leave a distant goal out of reach.
- To intercept the Moon, start with W without marking a destination. Turn or dive when the warning appears to dodge it.
- The canopy starts filling below 34.5 km. For a soft landing, release Dive and deploy before terrain closes in. Dragging the view changes the compass and camera independently of the flight path.
- Nova wears a full-face helmet with simulated hair. Switch to Classic to use the earlier pilot.

## World

Earth imagery, ocean and lake masks, and global elevation data share a spherical coordinate system. The terrain mesh stays anchored to a 64 m grid in the compressed game world. Each flight starts with a fresh local projection. The distances, mountain heights and speed profile are scaled for play. Major landforms follow the map. Local ridges, vegetation, waves and clouds are synthesized. Individual buildings and streets are outside the map's resolution.

## Development

Use Node.js with npm. Run `npm ci` to install dependencies, `npm test` for the simulation and geography tests and `npm run build` to regenerate the standalone HTML.

The [map credits](assets/CREDITS.txt) and the licenses for Three.js, Orbitron, Space Grotesk and Space Mono are embedded in the HTML. The bundled elevation grid is a gzip-compressed array of 8192 × 4096 bytes in south-to-north rows. No network requests are needed for map tiles.
