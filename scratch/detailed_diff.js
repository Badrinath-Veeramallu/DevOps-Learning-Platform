const fs = require('fs');

function showDiff(p1, p2, name) {
  const f1 = fs.readFileSync(p1, 'utf8').split('\n');
  const f2 = fs.readFileSync(p2, 'utf8').split('\n');
  console.log(`=== ${name} (Existing: ${f1.length} lines, ZIP: ${f2.length} lines) ===`);
  
  // Check lines in existing not in ZIP or vice versa
  console.log('--- Top level differences / features in existing: ---');
  if (name.includes('StepAnimation.jsx')) {
    // Check key prop handling, onFinish, autoplay etc.
    const keys = ['onFinish', 'fallbackTitle', 'autoPlay', 'isCompleted', 'useRef', 'useEffect'];
    for (const k of keys) {
      console.log(`Contains "${k}": existing=${f1.some(l => l.includes(k))}, zip=${f2.some(l => l.includes(k))}`);
    }
  }
}

showDiff('web/src/components/animations/StepAnimation.jsx', 'scratch/aws-animations-extracted/aws-animations/StepAnimation.jsx', 'StepAnimation.jsx');
showDiff('web/src/components/animations/stepEngine.js', 'scratch/aws-animations-extracted/aws-animations/stepEngine.js', 'stepEngine.js');
showDiff('web/src/components/animations/StepAnimation.css', 'scratch/aws-animations-extracted/aws-animations/StepAnimation.css', 'StepAnimation.css');
