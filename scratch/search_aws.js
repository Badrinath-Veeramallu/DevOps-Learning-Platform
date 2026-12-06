const fs = require('fs');
const path = require('path');

function searchDir(dir, pattern) {
  let results = [];
  const files = fs.readdirSync(dir);
  for (const f of files) {
    if (['node_modules', 'dist', '.git', 'build', '.system_generated'].includes(f)) continue;
    const full = path.join(dir, f);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      results = results.concat(searchDir(full, pattern));
    } else if (/\.(jsx?|tsx?|json)$/.test(f)) {
      const content = fs.readFileSync(full, 'utf8');
      if (pattern.test(content) || pattern.test(f)) {
        results.push(full);
      }
    }
  }
  return results;
}

console.log('web/src matches:', JSON.stringify(searchDir('web/src', /\b(aws|fargate|ecs|ecr)\b/i), null, 2));
console.log('server/src matches:', JSON.stringify(searchDir('server/src', /\b(aws|fargate|ecs|ecr)\b/i), null, 2));
