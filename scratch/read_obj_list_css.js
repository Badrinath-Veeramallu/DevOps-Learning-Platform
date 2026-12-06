const fs = require('fs');
const css = fs.readFileSync('web/src/App.css', 'utf8');

const start = css.indexOf('.objectives-list');
if (start !== -1) {
  console.log(css.slice(start - 100, start + 800));
}
