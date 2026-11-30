import app from './app.js';
import { env } from './config/env.js';
import connectDatabase from './config/database.js';

async function startServer() {
  await connectDatabase();
  app.listen(env.port, () => {
    console.log(`HireSphere API listening on port ${env.port}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start HireSphere API:', error);
  process.exitCode = 1;
});