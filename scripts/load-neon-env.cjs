const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('../equilx-backend/node_modules/dotenv');

// Deployment-provided variables take precedence over the local Neon file.
const file = path.join(__dirname, '..', '.env.local');
if (fs.existsSync(file)) {
  const values = dotenv.parse(fs.readFileSync(file));
  for (const key of ['DATABASE_URL', 'DATABASE_URL_UNPOOLED']) {
    if (!process.env[key] && values[key]) process.env[key] = values[key];
  }
}
