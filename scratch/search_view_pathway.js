const fs = require('fs');
const path = require('path');

function searchDir(dir, pattern) {
  let results = [];
  const files = fs.readdirSync(dir);
  for (const f of files) {
    if (['node_modules', 'dist', '.git', 'build'].includes(f)) continue;
    const full = path.join(dir, f);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      results = results.concat(searchDir(full, pattern));
    } else if (/\.(jsx?|tsx?)$/.test(f)) {
      const content = fs.readFileSync(full, 'utf8');
      if (pattern.test(content)) {
        results.push(full);
      }
    }
  }
  return results;
}

console.log('Files with View Pathway:', searchDir('web/src', /View Pathway/i));
