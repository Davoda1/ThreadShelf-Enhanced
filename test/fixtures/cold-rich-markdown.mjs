// A moderately long authored answer with a saved request between prose and a table.
export const request = '{"async_image_group":{"layout":"carousel","query":["letterpress specimens"],"numPerQuery":1}}';
export const workshop = [
  '## Preparing bound specimens',
  ...Array.from({length:30}, (_,i) =>
    '**Edition ' + (i+1) + '** was checked for consistent margins and complete registration. ' +
    'Keep each sheet in its original folder while measuring the amount of visible paper beyond the printed border. ' +
    'The worksheet records the direction of the grain before the binder trims any edge.'),
  'Place the recorded proof sheets here.',
  '~~~json\n' + request + '\n~~~',
  '## Measurement register',
  '| Edition | Measurement |\n| --- | --- |\n' +
    Array.from({length:12},(_,i)=>'| Plate '+(i+1)+' | [Field note '+(i+1)+'](https://archive.example/specimens/'+(i+1)+') |').join('\n'),
  'All plate positions and measurements remain available.',
].join('\n\n');

// Model the cumulative cost of time checks on a slow first run. The real elapsed-time
// guard still operates, and deliberate delay at any one step still trips that guard.
export function withColdClock(run) {
  const now = Date.now;
  let time = 0;
  try {
    Date.now = () => (time += .125);
    return run();
  } finally { Date.now = now; }
}
