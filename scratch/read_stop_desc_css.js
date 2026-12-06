const fs = require('fs');
const css = fs.readFileSync('web/src/App.css', 'utf8');

const idx = css.indexOf('.stop-desc');
console.log(css.slice(idx - 200, idx + 600));
