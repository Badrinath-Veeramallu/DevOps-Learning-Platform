const fs = require('fs');
const css = fs.readFileSync('web/src/App.css', 'utf8');

const idx = css.indexOf('.btn-stop-secondary:hover');
console.log(css.slice(idx - 100, idx + 400));
