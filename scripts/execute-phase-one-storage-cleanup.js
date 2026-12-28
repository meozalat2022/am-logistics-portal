
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { supabaseAdmin } from "../src/lib/supabase.js";

const EXECUTE_MODE = process.argv.includes("--execute");

const FILES = [
  {
    bucket: "rfq-documents",
    folder: "cmxuxq4de0000iwttg3q8smeh",
    name: "a1a56f10-0f7e-448d-bea4-88c04fa584bd-AM Logistics Portal.pdf",
    size: 102187,
  },
  {
    bucket: "rfq-documents",
    folder: "cmxvvcvty0000kgttbzk2pqzr",
    name: "55d6db4a-62b7-40a6-8902-ddc44d39e1dd-AM Logistics Portal.pdf",
    size: 102187,
  },
  {
    bucket: "rfq-documents",
    folder: "cmxwdp0su000a7wtt41zdrif3",
    name: "2ae3466f-35fe-47f7-bedc-afe561f6d3e1-AM Logistics Portal.pdf",
    size: 102187,
  },
  {
    bucket: "rfq-documents",
    folder: "cmy4mz6tx00028stt3v9anhd2",
    name: "c93e3769-46bc-4257-bcda-f45bcfabe596-SAL-Test-Customer-Request.pdf",
    size: 54899,
  },
  {
    bucket: "company-documents",
    folder: "documents",
    name: "e45207fb-c7c7-45cc-a364-43b544a47f5b-________ ___ ______.pdf",
    size: 40697,
  },
];

function getStoragePath(file) {
  return `${file.folder}/${file.name}`;
}

async function verifyFile(file, shouldExist = true) {
  const { data, error } = await supabaseAdmin.storage
    .from(file.bucket)
    .list(file.folder, {
      search: file.name,
      limit: 100,
    });

  if (error) {
    throw new Error(
      `Storage verification failed for ${file.bucket}/${getStoragePath(file)}: ${error.message}`
    );
  }

  const matches = (data || []).filter(
    (item) => item.name === file.name
  );

  if (shouldExist) {
    if (matches.length !== 1) {
      throw new Error(
        `STOP: Expected exactly one matching file in ${file.bucket}/${file.folder}; found ${matches.length}.`
      );
    }

    const actualSize = Number(matches[0].metadata?.size);

    if (actualSize !== file.size) {
      throw new Error(
        `STOP: File size mismatch for ${file.name}. Expected ${file.size}, found ${actualSize}.`
      );
    }

    return {
      bucket: file.bucket,
      path: getStoragePath(file),
      size: actualSize,
      exists: true,
    };
  }

  if (matches.length !== 0) {
    throw new Error(
      `Verification failed: ${file.bucket}/${getStoragePath(file)} still exists.`
    );
  }

  return {
    bucket: file.bucket,
    path: getStoragePath(file),
    exists: false,
  };
}

async function verifyAllFiles() {
  console.log("\nVERIFYING EXACT STORAGE OBJECTS...");

  const results = [];

  for (const file of FILES) {
    results.push(await verifyFile(file, true));
  }

  console.log("All five files verified.");
  return results;
}

async function main() {
  console.log("\nAM LOGISTICS - PHASE ONE STORAGE CLEANUP");
  console.log(
    EXECUTE_MODE
      ? "MODE: EXECUTION REQUESTED"
      : "MODE: DRY RUN - READ ONLY"
  );

  const verifiedFiles = await verifyAllFiles();

  const totalSize = verifiedFiles.reduce(
    (sum, file) => sum + file.size,
    0
  );

  console.log("\nEXPECTED DELETION:");
  console.log("rfq-documents: 4 files");
  console.log("company-documents: 1 file");
  console.log("Total files:", FILES.length);
  console.log("Total size:", totalSize, "bytes");

  console.log("\nBUCKETS TO PRESERVE:");
  console.log("rfq-documents");
  console.log("company-documents");
  console.log("No buckets or folders will be deleted.");

  if (!EXECUTE_MODE) {
    console.log("\nDRY RUN COMPLETED.");
    console.log("No Storage objects were modified.");
    return;
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    console.log("\nWARNING: THIS WILL DELETE FIVE STORAGE OBJECTS.");
    const answer = await rl.question(
      'Type exactly "DELETE FIVE PHASE ONE STORAGE FILES" to continue: '
    );

    if (answer !== "DELETE FIVE PHASE ONE STORAGE FILES") {
      console.log("\nConfirmation did not match. No deletion performed.");
      return;
    }
  } finally {
    rl.close();
  }

  // Recheck all five objects immediately before deletion.
  await verifyAllFiles();

  const deletionResults = [];

  for (const bucket of ["rfq-documents", "company-documents"]) {
    const paths = FILES
      .filter((file) => file.bucket === bucket)
      .map(getStoragePath);

    if (paths.length === 0) continue;

    console.log(`\nDeleting ${paths.length} object(s) from ${bucket}...`);

    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .remove(paths);

    if (error) {
      throw new Error(
        `Storage deletion failed in ${bucket}: ${error.message}`
      );
    }

    deletionResults.push({
      bucket,
      requestedPaths: paths,
      returnedObjects: data || [],
    });
  }

  console.log("\nVERIFYING DELETION...");

  const finalResults = [];

  for (const file of FILES) {
    finalResults.push(await verifyFile(file, false));
  }

  const report = {
    generatedAt: new Date().toISOString(),
    mode: "EXECUTED",
    deletedObjectCount: finalResults.length,
    deletedBytes: totalSize,
    deletionResults,
    finalVerification: finalResults,
    bucketsDeleted: false,
    foldersDeleted: false,
  };

  const outputPath = path.join(
    process.cwd(),
    "backups",
    "phase-one-storage-cleanup-report.json"
  );

  fs.mkdirSync(path.dirname(outputPath), {
    recursive: true,
  });

  fs.writeFileSync(
    outputPath,
    JSON.stringify(report, null, 2),
    "utf8"
  );

  console.log("\nSTORAGE CLEANUP VERIFIED.");
  console.log("Deleted and verified absent:", finalResults.length);
  console.log("Deleted bytes:", totalSize);
  console.log("Report saved:", outputPath);
  console.log("Both Storage buckets remain intact.");
}

main()
  .catch((error) => {
    console.error("\nSTORAGE CLEANUP STOPPED:");
    console.error(error);
    console.error(
      "\nIf a deletion request partially succeeded, inspect Storage before retrying."
    );
    process.exitCode = 1;
  });
