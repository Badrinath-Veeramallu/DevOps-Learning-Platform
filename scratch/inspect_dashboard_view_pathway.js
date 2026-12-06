const fs = require('fs');
const content = fs.readFileSync('web/src/pages/Dashboard.jsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, idx) => {
  if (l.toLowerCase().includes('view pathway') || l.includes('handleSelectTrack') || l.includes('hasPathway')) {
    console.log(`L${idx + 1}: ${l}`);
  }
});
