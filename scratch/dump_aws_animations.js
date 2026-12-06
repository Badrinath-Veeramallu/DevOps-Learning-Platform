const data = require('../web/src/components/animations/aws-animations.json');

data.modules.forEach((m) => {
  console.log(`\n=== Module ${m.id}: ${m.title} ===`);
  m.subtopics.forEach((s) => {
    console.log(`  [${s.id}] "${s.title}" (steps: ${s.steps.length})`);
  });
});
