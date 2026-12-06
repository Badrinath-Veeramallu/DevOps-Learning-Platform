const fs = require('fs');
const css = fs.readFileSync('web/src/App.css', 'utf8');

const idx = css.indexOf('.pathway-svg-curve');
if (idx !== -1) {
  console.log(css.slice(idx - 50, idx + 600));
}
