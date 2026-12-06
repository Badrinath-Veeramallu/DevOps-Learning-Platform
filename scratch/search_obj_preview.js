const fs = require('fs');
const path = require('path');
function search(dir) {
  for (const f of fs.readdirSync(dir)) {
    if (['node_modules', 'dist', '.git'].includes(f)) continue;
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) search(p);
    else if (/\.(jsx?|css)$/.test(f)) {
      const content = fs.readFileSync(p, 'utf8');
      if (content.includes('stop-objectives-preview')) console.log(p);
    }
  }
}
search('web/src');
