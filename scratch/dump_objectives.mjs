import { awsCurriculum } from '../web/src/data/awsCurriculum.js';

awsCurriculum.forEach(m => {
  console.log(`\nModule ${m.id} (${m.shortTitle}): ${m.objectives.length} objectives`);
  m.objectives.forEach((obj, idx) => {
    console.log(`  ${idx + 1}. ${obj}`);
  });
});
