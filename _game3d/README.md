# Kerala Getaway 3D

The standalone game runs from `resources/getaway3d/`. The start button enables audio. A WebGL 2 browser is required. Personal bests are stored locally under `kg3-run` and `kg3-ride`. The game makes no calls to the 2D leaderboard.

## Rebuild from the repository root

```sh
npm install --prefix _game3d --no-save --package-lock=false three@0.171.0 esbuild@0.25.0
_game3d/node_modules/.bin/esbuild _game3d/chase.js --bundle --minify --legal-comments=inline --outfile=resources/getaway3d/game.js
python3 -m http.server 8000
```

Open http://localhost:8000/resources/getaway3d/ and check both modes. Swipe sideways or use the arrow keys to move. Tap or press Space to jump or use turbo. Press P to pause.

## Credits

The police car, sports sedan and taxi are from [Kenney’s Car Kit](https://kenney.nl/assets/car-kit) (CC0). The waterfront, characters, scooter, soundtrack and sound effects were created for this game. The game directory includes the Three.js MIT license and the Barlow and Caveat font licenses.
