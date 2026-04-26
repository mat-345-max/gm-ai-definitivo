import { Collection, Document, MongoClient } from "mongodb";

export const mongoUri = String(process.env.MONGODB_URI || "").trim();
export const mongoDbName = String(process.env.MONGODB_DB_NAME || "").trim();
export const mongoLogsCollection = String(process.env.MONGODB_LOGS_COLLECTION || "recommendation_logs").trim();

export const mongoEnabled = Boolean(mongoUri && mongoDbName && mongoLogsCollection);

let mongoClient: MongoClient | null = null;
let mongoPromise: Promise<MongoClient> | null = null;

export async function getMongoClient() {
  if (!mongoEnabled) {
    console.warn("MongoDB disabled: faltan variables MONGODB_URI / MONGODB_DB_NAME / MONGODB_LOGS_COLLECTION");
    return null;
  }

  if (mongoClient) {
    return mongoClient;
  }

  if (!mongoPromise) {
    mongoPromise = MongoClient.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000
    })
      .then(async (client) => {
        await client.db(mongoDbName).command({ ping: 1 });
        console.log(`MongoDB connected: db=${mongoDbName} collection=${mongoLogsCollection}`);
        mongoClient = client;
        return client;
      })
      .catch((error) => {
        console.error("MongoDB connection error:", error);
        mongoPromise = null;
        throw error;
      });
  }

  return mongoPromise;
}

export async function getMongoCollection<T extends Document = Document>(): Promise<Collection<T> | null> {
  const client = await getMongoClient();
  if (!client) {
    return null;
  }

  return client.db(mongoDbName).collection<T>(mongoLogsCollection);
}
