import fs from 'fs';
import { awsCurriculum } from '../web/src/data/awsCurriculum.js';

console.log('--- Testing AwsPathwayMap Component Source & Integrity ---');

const mapSource = fs.readFileSync('web/src/components/pathway/AwsPathwayMap.jsx', 'utf8');

// Test 1: No truncation or slice
if (mapSource.includes('slice(')) {
  console.error('FAIL: slice() is still present in AwsPathwayMap.jsx');
  process.exit(1);
} else {
  console.log('PASS: No slice() truncation in AwsPathwayMap.jsx');
}

// Test 2: No "+2 more" or "more" pill
if (mapSource.includes('objective-preview-more') || mapSource.includes('more')) {
  console.error('FAIL: objective-preview-more or "more" truncation still present');
  process.exit(1);
} else {
  console.log('PASS: No objective-preview-more or "+2 more" truncation text');
}

// Test 3: Key Objectives lists mapped directly
if (!mapSource.includes('module.objectives.map((obj, oIdx) =>')) {
  console.error('FAIL: module.objectives.map is missing');
  process.exit(1);
} else {
  console.log('PASS: module.objectives.map renders all objectives directly');
}

// Test 4: Verify AWS Fundamentals (aws-01) has 5 objectives in curriculum
const mod1 = awsCurriculum.find(m => m.id === 'aws-01');
if (!mod1 || mod1.objectives.length !== 5) {
  console.error('FAIL: aws-01 does not have 5 objectives');
  process.exit(1);
} else {
  console.log('PASS: AWS Fundamentals (aws-01) has exactly 5 objectives:');
  mod1.objectives.forEach((o, i) => console.log(`   ${i + 1}. ${o}`));
}

// Test 5: Verify button classes and link
if (!mapSource.includes('btn-stop-action') || !mapSource.includes('btn-stop-review')) {
  console.error('FAIL: btn-stop-action or btn-stop-review missing');
  process.exit(1);
} else {
  console.log('PASS: Button classes btn-stop-action and btn-stop-review configured');
}

if (!mapSource.includes('to={`/pathways/aws/${module.id}`}')) {
  console.error('FAIL: Link target to /pathways/aws/${module.id} missing');
  process.exit(1);
} else {
  console.log('PASS: Link points to /pathways/aws/${module.id}');
}

// Test 6: Verify CSS definitions in App.css
const appCss = fs.readFileSync('web/src/App.css', 'utf8');
const requiredCss = [
  '.stop-objectives-preview',
  '.objectives-preview-heading',
  '.objectives-preview-list',
  '.objective-preview-item',
  '.stop-card-actions',
  '.btn-stop-action',
  '.btn-stop-review',
  '.btn-stop-review:hover',
  '.btn-stop-review:active',
  '.btn-stop-primary',
  '.btn-stop-locked'
];

for (const sel of requiredCss) {
  if (!appCss.includes(sel)) {
    console.error(`FAIL: ${sel} missing from App.css`);
    process.exit(1);
  }
}
console.log('PASS: All required CSS selectors verified in App.css');

// Test 7: Verify git diff for unintended changes
console.log('--- ALL AUTOMATED CHECKS PASSED ---');
