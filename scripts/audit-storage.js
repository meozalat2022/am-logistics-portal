
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config();

async function main() {
  const { supabaseAdmin } = await import("../src/lib/supabase.js");

  const buckets = ["rfq-documents", "company-documents"];

  async function inspectFolder(bucket, folder = "") {
    let offset = 0;
    const limit = 100;

    while (true) {
      const { data: entries, error } = await supabaseAdmin.storage
        .from(bucket)
        .list(folder, {
          limit,
          offset,
          sortBy: { column: "name", order: "asc" },
        });

      if (error) {
        throw new Error(
          `Unable to list ${bucket}/${folder}: ${error.message}`
        );
      }

      if (!entries?.length) break;

      for (const entry of entries) {
        const path = folder
          ? `${folder}/${entry.name}`
          : entry.name;

        const isFolder = entry.id === null;

        if (isFolder) {
          console.log(`[FOLDER] ${bucket}/${path}`);
          await inspectFolder(bucket, path);
        } else {
          console.log(`[FILE] ${bucket}/${path}`, {
            size: entry.metadata?.size ?? null,
            mimetype: entry.metadata?.mimetype ?? null,
          });
        }
      }

      if (entries.length < limit) break;
      offset += limit;
    }
  }

  for (const bucket of buckets) {
    console.log(`\n========== ${bucket} ==========`);

    const { data, error } = await supabaseAdmin.storage.getBucket(bucket);

    if (error) {
      throw new Error(`Bucket ${bucket}: ${error.message}`);
    }

    console.log("Bucket verified:", data.name);
    await inspectFolder(bucket);
  }

  console.log("\nRecursive storage audit completed.");
  console.log("No files were modified.");
}

main().catch((error) => {
  console.error("STORAGE AUDIT FAILED:", error.message);
  process.exitCode = 1;
});
