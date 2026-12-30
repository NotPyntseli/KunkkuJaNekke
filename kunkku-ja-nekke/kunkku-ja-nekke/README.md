# Kunkku ja nekke

A card game for 2 to 4 players with a normal 52-card deck. Get rid of your cards first to become Kunkku. The last player holding cards is Nekke. Play with friends online or against bots.

## Put it on the web with GitHub Pages

1. Upload these files to a **public** repository (Pages needs a paid plan for private ones), with `index.html` at the top level.
2. Open **Settings**, then **Pages**. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
3. After a few minutes the game is at `https://YOUR-NAME.github.io/REPOSITORY-NAME/`.

## Play with friends

Open a table and send your friends the link or the 6-character code. They need no account. The game runs in the browser of the player who opened the table, so that page has to stay open.

Browsers connect directly to each other with [PeerJS](https://peerjs.com). Its free public service introduces the players and relays the connection when a direct one is not possible. Because the connection is direct, players' browsers can see each other's IP addresses, so play with people you know. Some strict work or school networks block it.

## Files

- `rules.js`: the rules and the bots
- `game.js`: the menu and the table
- `net.js`: the online connection
- `progress.js`: achievements, saved in the browser
- `music.js`, `scene.js`: the music and the menu city
- `peerjs.min.js`: PeerJS 1.5.5 (MIT licence, see `peerjs-LICENSE.txt`)
- `test/rules.test.js`: rule tests, run with `node test/rules.test.js`
