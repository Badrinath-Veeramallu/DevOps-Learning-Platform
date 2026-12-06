const fs = require('fs');
const content = fs.readFileSync('web/src/pages/Dashboard.jsx', 'utf8');
const lines = content.split('\n');
lines.forEach((l, idx) => {
  if (l.toLowerCase().includes('start learning') || l.toLowerCase().includes('handlecontinue') || l.includes('handleSelectTrack')) {
    console.log(`L${idx + 1}: ${l}`);
  }
});
