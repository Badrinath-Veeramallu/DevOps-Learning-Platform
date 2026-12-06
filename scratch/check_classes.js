const fs = require('fs');
const css = fs.readFileSync('web/src/App.css', 'utf8');

const classes = [
  'pathway-stop-card',
  'stop-card-title',
  'stop-card-summary',
  'stop-objectives-preview',
  'objectives-preview-list',
  'objective-preview-item',
  'objective-preview-more',
  'stop-title',
  'stop-desc',
  'stop-card-footer',
  'stop-obj-count',
  'btn-stop-action',
  'btn-stop-review',
  'btn-stop-primary',
  'btn-stop-locked'
];

for (const c of classes) {
  const exists = css.includes('.' + c);
  console.log(`.${c}: ${exists}`);
}
