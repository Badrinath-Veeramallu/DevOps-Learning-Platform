import { awsCurriculum } from '../web/src/data/awsCurriculum.js';

console.log('Total modules:', awsCurriculum.length);
let totalSections = 0;
awsCurriculum.forEach(m => {
  console.log(`[${m.id}] ${m.shortTitle}: ${m.sections.length} subtopics`);
  totalSections += m.sections.length;
});
console.log('Total sections:', totalSections);
