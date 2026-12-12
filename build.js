// Static build for GitHub Pages: public/ plus the read-only API as plain JSON files, in dist/.
// Forms (enquiries, newsletter, print checkout) need server.js and say so on a static host.
const fs = require('node:fs');
const path = require('node:path');

const dist = path.join(__dirname, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(path.join(__dirname, 'public'), dist, { recursive: true });
fs.mkdirSync(path.join(dist, 'api'));
for (const name of ['artworks', 'series', 'site']) {
  fs.copyFileSync(path.join(__dirname, 'data', `${name}.json`), path.join(dist, 'api', name));
}
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
// The hosted preview sits behind a simple password; the local server does not.
fs.copyFileSync(path.join(__dirname, 'gate.js'), path.join(dist, 'gate.js'));
const html = path.join(dist, 'index.html');
fs.writeFileSync(html, fs.readFileSync(html, 'utf8')
  // GitHub Pages caches files for 10 minutes; a version per build makes a push show at once.
  .replace(/(src|href)="(app\.js|brush\.js|style\.css)"/g, `$1="$2?v=${Date.now()}"`)
  .replace('</head>', `<style>html.locked body > :not(#gate) { display: none; } #gate { max-width: 320px; margin: 20vh auto; display: grid; gap: 16px; }</style>
<script src="gate.js?v=${Date.now()}"></script>
</head>`));
console.log('built dist/');
