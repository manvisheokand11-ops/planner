import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { ensureSeedData } from './seed/seedDemo.js';

async function startServer() {
  await connectDatabase();
  await ensureSeedData();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`PLANNER MERN backend listening on http://127.0.0.1:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PLANNER MERN backend:', err);
  process.exit(1);
});
