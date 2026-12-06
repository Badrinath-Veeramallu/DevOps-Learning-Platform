const fs = require('fs');

const progressService = fs.readFileSync('web/src/services/progressService.js', 'utf8');
console.log('--- progressService.js PATHWAYS ---');
const matchPS = progressService.match(/PATHWAYS\s*=\s*\[([\s\S]*?)\];/);
if (matchPS) console.log(matchPS[0]);

const progressController = fs.readFileSync('server/src/controllers/progressController.js', 'utf8');
console.log('--- progressController.js PATHWAY_PREREQUISITES ---');
const matchPC = progressController.match(/PATHWAY_PREREQUISITES\s*=\s*\{([\s\S]*?)\};/);
if (matchPC) console.log(matchPC[0]);

const dashboard = fs.readFileSync('web/src/pages/Dashboard.jsx', 'utf8');
console.log('--- Dashboard.jsx learningPaths ---');
const matchD = dashboard.match(/learningPaths\s*=\s*\[([\s\S]*?)\];/);
if (matchD) {
  console.log(matchD[0].slice(0, 1000));
}

const app = fs.readFileSync('web/src/App.jsx', 'utf8');
console.log('--- App.jsx routes with pathway ---');
const lines = app.split('\n').filter(l => l.includes('pathway') || l.includes('ModulePage'));
console.log(lines.join('\n'));
