import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn, type ChildProcess } from "node:child_process";
import mongoose from "mongoose";
import { DB_NAME, MONGODB_URI, MONGO_DATA_DIR, MONGO_PORT } from "./config.js";

export type StorageEngineKind = "mongodb_uri" | "mongodb_persistent" | "in_memory_fallback";

export interface DbStatus {
  engine: StorageEngineKind;
  label: string;
  uri: string | null;
  blocker: string | null;
}

let mongodProcess: ChildProcess | null = null;
let startedOwnMongod = false;
let currentStatus: DbStatus = {
  engine: "in_memory_fallback",
  label: "Connecting...",
  uri: null,
  blocker: null
};

export function getDbStatus(): DbStatus {
  return currentStatus;
}

export function isMongoConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

function isPortOpen(port: number, host = "127.0.0.1"): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    const done = (result: boolean) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(500);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

async function waitForPort(port: number, timeoutMs = 15000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isPortOpen(port)) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

export async function connectDatabase(overrideUri?: string): Promise<DbStatus> {
  const explicitUri = overrideUri ?? MONGODB_URI;

  if (explicitUri) {
    try {
      await mongoose.connect(explicitUri, {
        serverSelectionTimeoutMS: 6000,
        dbName: overrideUri ? undefined : DB_NAME
      });
      currentStatus = {
        engine: "mongodb_uri",
        label: "MongoDB (configured URI)",
        uri: explicitUri.replace(/\/\/([^:]+):([^@]+)@/, "//***:***@"),
        blocker: null
      };
      return currentStatus;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      currentStatus = {
        engine: "in_memory_fallback",
        label: "Temporary in-memory preview (MongoDB URI unreachable)",
        uri: null,
        blocker: msg
      };
      return currentStatus;
    }
  }

  // Try connecting to an already-running Katori persistent mongod on MONGO_PORT
  const localUri = `mongodb://127.0.0.1:${MONGO_PORT}/${DB_NAME}`;
  if (await isPortOpen(MONGO_PORT)) {
    try {
      await mongoose.connect(localUri, { serverSelectionTimeoutMS: 4000 });
      currentStatus = {
        engine: "mongodb_persistent",
        label: `MongoDB persistent (127.0.0.1:${MONGO_PORT})`,
        uri: localUri,
        blocker: null
      };
      return currentStatus;
    } catch {
      // Fall through to try spawning
    }
  }

  // Launch isolated local mongod with persistent WiredTiger directory
  try {
    ensureDir(MONGO_DATA_DIR);
    const logPath = path.join(path.dirname(MONGO_DATA_DIR), "mongod.log");
    mongodProcess = spawn(
      "mongod",
      [
        "--bind_ip",
        "127.0.0.1",
        "--port",
        String(MONGO_PORT),
        "--dbpath",
        MONGO_DATA_DIR,
        "--storageEngine",
        "wiredTiger",
        "--logpath",
        logPath,
        "--logappend"
      ],
      {
        stdio: "ignore",
        windowsHide: true
      }
    );
    startedOwnMongod = true;

    let spawnError: Error | null = null;
    mongodProcess.once("error", (err) => {
      spawnError = err;
    });

    const ready = await waitForPort(MONGO_PORT, 15000);
    if (spawnError) {
      throw spawnError;
    }
    if (!ready) {
      throw new Error(`Timed out waiting for local mongod on 127.0.0.1:${MONGO_PORT}`);
    }

    await mongoose.connect(localUri, { serverSelectionTimeoutMS: 5000 });
    currentStatus = {
      engine: "mongodb_persistent",
      label: `MongoDB persistent (127.0.0.1:${MONGO_PORT})`,
      uri: localUri,
      blocker: null
    };
    return currentStatus;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await stopOwnedMongod();
    currentStatus = {
      engine: "in_memory_fallback",
      label: "Temporary in-memory preview (MongoDB unavailable)",
      uri: null,
      blocker: msg
    };
    return currentStatus;
  }
}

export async function stopOwnedMongod(): Promise<void> {
  if (startedOwnMongod && mongodProcess && !mongodProcess.killed) {
    const proc = mongodProcess;
    mongodProcess = null;
    startedOwnMongod = false;
    try {
      proc.kill("SIGTERM");
    } catch {
      // ignore
    }
  }
}

export async function disconnectDatabase(stopDaemon = false): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (stopDaemon) {
    await stopOwnedMongod();
  }
}

