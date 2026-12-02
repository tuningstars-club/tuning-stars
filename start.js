const path = require('node:path');
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
require('./persist').restore(path.join(DATA, 'app.db')).then(r => console.log('restore:', r)).catch(e => { console.error('restore FAILED, refusing to start with an empty database:', e.message); process.exit(1); }).then(() => require('./server.js'));
