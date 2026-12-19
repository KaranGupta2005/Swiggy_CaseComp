import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "../../..");

dotenv.config({ path: path.join(REPO_ROOT, ".env") });

export const API_PORT = Number(process.env.API_PORT || process.env.PORT || 4000);
export const API_HOST = process.env.API_HOST || "127.0.0.1";
export const MONGO_PORT = Number(process.env.KATORI_MONGO_PORT || 27019);
export const MONGO_DATA_DIR = process.env.KATORI_MONGO_DATA_DIR
  ? path.resolve(process.env.KATORI_MONGO_DATA_DIR)
  : path.join(REPO_ROOT, ".data", "mongo");
export const MONGODB_URI = process.env.MONGODB_URI || "";
export const DB_NAME = process.env.KATORI_DB_NAME || "katori_dtu";
export const STUDY_DB_NAME = process.env.KATORI_STUDY_DB_NAME || "katori_dtu_study";

export const DEMO_COOKIE_NAME = "katori_sid";
export const STUDY_COOKIE_NAME = "katori_study_sid";
export const CURRENT_STUDY_VERSION = "dtu-v1";

export const SWIGGY_MCP_URL = process.env.SWIGGY_MCP_URL || "https://mcp.swiggy.com/food";
export const SWIGGY_MCP_ENV = process.env.SWIGGY_MCP_ENV || "localhost_dev";
export const SWIGGY_MCP_REDIRECT_URI =
  process.env.SWIGGY_MCP_REDIRECT_URI || `http://127.0.0.1:${API_PORT}/api/mcp/auth/callback`;

