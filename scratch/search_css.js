const fs = require('fs');
const css = fs.readFileSync('web/src/App.css', 'utf8');

const patterns = ['btn-pathway-action', 'btn-stop-action', 'stop-objectives-preview', 'btn-secondary-action', 'stop-card-actions', 'btn-stop-review', 'btn-stop-primary'];

for (const p of patterns) {
  let idx = 0;
  let matches = [];
  while ((idx = css.indexOf(p, idx)) !== -1) {
    const start = Math.max(0, idx - 50);
    const end = Math.min(css.length, idx + 150);
    matches.push(css.slice(start, end).replace(/\r?\n/g, ' '));
    idx += p.length;
  }
  console.log(`Pattern "${p}": found ${matches.length} times`);
  matches.forEach(m => console.log('   ', m));
}
