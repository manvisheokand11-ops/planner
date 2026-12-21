import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env } from './env.js';

let localMongoServer: { stop: () => Promise<boolean> } | null = null;

export async function connectDatabase(uriOverride?: string) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = uriOverride || env.mongodbUri;

  if (!uri) {
    if (env.nodeEnv === 'production') {
      throw new Error(
        'MONGODB_URI is not configured. Add your MongoDB Atlas connection string to .env or server/.env.'
      );
    }

    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const dbPath = path.resolve(__dirname, '../../.mongo-data');
    fs.mkdirSync(dbPath, { recursive: true });

    const pkgName = 'mongodb-memory-server';
    const { MongoMemoryServer } = (await import(pkgName)) as {
      MongoMemoryServer: {
        create: (opts?: unknown) => Promise<{ getUri: () => string; stop: () => Promise<boolean> }>;
      };
    };
    try {
      const server = await MongoMemoryServer.create({
        instance: {
          dbPath,
          storageEngine: 'wiredTiger',
        },
      });
      localMongoServer = server;
      uri = server.getUri();
      console.log(
        `[MongoDB] Started local persistent mongod (${dbPath}). Set MONGODB_URI in .env to switch to MongoDB Atlas.`
      );
    } catch {
      const server = await MongoMemoryServer.create();
      localMongoServer = server;
      uri = server.getUri();
      console.log(
        '[MongoDB] Started local in-memory mongod. Set MONGODB_URI in .env to connect to MongoDB Atlas.'
      );
    }
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });
  return mongoose.connection;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (localMongoServer) {
    await localMongoServer.stop();
    localMongoServer = null;
  }
}
