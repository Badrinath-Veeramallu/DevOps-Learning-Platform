const fs = require('fs');

function compareFiles(path1, path2) {
  if (!fs.existsSync(path1) || !fs.existsSync(path2)) {
    return `One or both files do not exist: ${path1}, ${path2}`;
  }
  const f1 = fs.readFileSync(path1, 'utf8');
  const f2 = fs.readFileSync(path2, 'utf8');
  if (f1 === f2) {
    return 'EXACT MATCH';
  }
  return `DIFFERENT: ${path1} (${f1.length} chars) vs ${path2} (${f2.length} chars)`;
}

console.log('StepAnimation.jsx:', compareFiles(
  'web/src/components/animations/StepAnimation.jsx',
  'scratch/aws-animations-extracted/aws-animations/StepAnimation.jsx'
));

console.log('stepEngine.js:', compareFiles(
  'web/src/components/animations/stepEngine.js',
  'scratch/aws-animations-extracted/aws-animations/stepEngine.js'
));

console.log('StepAnimation.css:', compareFiles(
  'web/src/components/animations/StepAnimation.css',
  'scratch/aws-animations-extracted/aws-animations/StepAnimation.css'
));
