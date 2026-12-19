import { connectDatabase, disconnectDatabase } from "../db.js";
import { StudyResponseModel } from "../models.js";

async function clearStudy() {
  if (!process.argv.includes("--confirm-delete-all-study-responses")) {
    console.error(
      "Refusing to delete study records without explicit confirmation flag.\n" +
        "Run:\n  npm run study:clear -- --confirm-delete-all-study-responses"
    );
    process.exit(1);
  }

  const status = await connectDatabase();
  if (status.engine === "in_memory_fallback") {
    console.error("Cannot clear: MongoDB is not reachable.", status.blocker);
    process.exit(1);
  }

  const result = await StudyResponseModel.deleteMany({});
  console.log(`Deleted ${result.deletedCount} anonymous study response(s) from study_responses.`);
  await disconnectDatabase(false);
}

clearStudy().catch(async (err) => {
  console.error("Clear failed:", err);
  await disconnectDatabase(false);
  process.exit(1);
});

