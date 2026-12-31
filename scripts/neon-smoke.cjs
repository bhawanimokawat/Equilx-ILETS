require('./load-neon-env.cjs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..', 'equilx-backend'));
require('../equilx-backend/node_modules/dotenv').config({ quiet: true });

async function main() {
  const { prisma } = require('../equilx-backend/src/config/database');
  let server;
  try {
    const app = require('../equilx-backend/src/app');
    server = await new Promise((resolve, reject) => {
      const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
      listener.on('error', reject);
    });
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/health`);
    console.log('Express health HTTP:', response.status);
    if (!response.ok) throw new Error('Health endpoint failed');
    const rows = await prisma.$queryRaw`SELECT 1 AS ok`;
    console.log('Neon Prisma SELECT 1:', rows[0].ok);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await prisma.$disconnect();
  }
}
main().then(() => process.exit(0)).catch(error => {
  console.error('Smoke test failed:', error.code || error.name);
  process.exit(1);
});
