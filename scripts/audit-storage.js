
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config();

async function main() {
  const { supabaseAdmin } = await import("../src/lib/supabase.js");

  const buckets = ["rfq-documents", "company-documents"];

  for (const bucketName of buckets) {
    console.log(`\n================================`);
    console.log(`BUCKET: ${bucketName}`);
    console.log("================================");

    const { data: bucket, error: bucketError } =
      await supabaseAdmin.storage.getBucket(bucketName);

    if (bucketError) {
      console.error("Bucket inspection failed:", bucketError.message);
      continue;
    }

    console.log("Bucket found:", bucket.name);

    const { data: files, error } = await supabaseAdmin.storage
      .from(bucketName)
      .list("", {
        limit: 1000,
        offset: 0,
        sortBy: { column: "name", order: "asc" },
      });

    if (error) {
      console.error("File listing failed:", error.message);
      continue;
    }

    if (!files?.length) {
      console.log("No files found at bucket root.");
      continue;
    }

    for (const file of files) {
      console.log({
        name: file.name,
        id: file.id,
        metadata: file.metadata,
      });
    }

    console.log(`Root entries: ${files.length}`);
  }

  console.log("\nStorage audit completed. No files were changed.");
}

main().catch((error) => {
  console.error("STORAGE AUDIT FAILED:", error.message);
  process.exitCode = 1;
});
