const fs = require('fs');
const css = fs.readFileSync('web/src/App.css', 'utf8');

const idx = css.indexOf('.btn-stop-locked');
console.log(idx !== -1 ? css.slice(idx - 50, idx + 200) : 'not found');
