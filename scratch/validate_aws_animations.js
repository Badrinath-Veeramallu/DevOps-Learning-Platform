const desktopData = require('../web/src/components/animations/aws-animations.json');
const mobileData = require('../web/src/components/animations/aws-animations.mobile.json');
const { findAnimation } = require('../web/src/components/animations/stepEngine');

console.log('--- Validating AWS Animation Data ---');
console.log('Course:', desktopData.course, '| Version:', desktopData.version);

let totalSubtopics = 0;
let totalSteps = 0;
let mobileSubtopics = 0;
let mobileSteps = 0;

for (const mod of desktopData.modules) {
  console.log(`Module ${mod.id}: ${mod.title} (${mod.subtopics.length} subtopics)`);
  for (const sub of mod.subtopics) {
    totalSubtopics++;
    totalSteps += sub.steps.length;

    // Verify lookup by ID and title
    const matchById = findAnimation(desktopData, sub.id);
    const matchByTitle = findAnimation(desktopData, sub.title);
    if (!matchById) console.error(`FAILED to find desktop subtopic by ID: ${sub.id}`);
    if (!matchByTitle) console.error(`FAILED to find desktop subtopic by Title: ${sub.title}`);

    // Verify mobile lookup
    const mMatchById = findAnimation(mobileData, sub.id);
    if (!mMatchById) {
      console.error(`FAILED to find mobile subtopic by ID: ${sub.id}`);
    } else {
      mobileSubtopics++;
      mobileSteps += mMatchById.steps.length;
    }
  }
}

console.log(`\nDesktop Total: ${totalSubtopics} subtopics, ${totalSteps} steps across ${desktopData.modules.length} modules.`);
console.log(`Mobile Total: ${mobileSubtopics} subtopics, ${mobileSteps} steps across ${mobileData.modules.length} modules.`);

if (totalSubtopics === 45 && totalSteps === 148 && mobileSubtopics === 45 && mobileSteps === 148) {
  console.log('\n>>> ALL 45 SUBTOPICS AND 148 STEPS VERIFIED 100% IN BOTH DESKTOP AND MOBILE DATASETS! <<<');
} else {
  console.error('\n>>> MISMATCH IN SUBTOPIC OR STEP COUNTS! <<<');
}
