const fs = require('fs');

for (let i = 1; i <= 7; i++) {
  const code = fs.readFileSync(`tools/aws-animations/generators/l${i}.js`, 'utf8');
  console.log(`\n--- Generator l${i}.js ---`);
  const lines = code.split('\n');
  lines.forEach(l => {
    if (l.includes('id:') || l.includes('title:')) {
      console.log('  ', l.trim());
    }
  });
}
