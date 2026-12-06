const fs = require('fs');
const css = fs.readFileSync('web/src/App.css', 'utf8');

const start = css.indexOf('.btn-stop-primary:hover');
if (start !== -1) {
  console.log(css.slice(start, start + 1500));
}
