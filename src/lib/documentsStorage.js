
import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase";

const BUCKET_NAME = "company-documents";
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;
const SIGNED_URL_EXPIRY_SECONDS = 300;

function sanitizeFilename(filename) {
  const safeName = String(filename || "document")
    .normalize("NFKC")
    .replace(/[\\/]/g, "_")
    .replace(/[^\w.\- ()]/g, "_")
    .replace(/\.{2,}/g, ".")
    .trim()
    .replace(/^\.+/, "");

  return safeName.slice(0, 150) || "document";
}

function validateStoragePath(storagePath) {
  if (
    typeof storagePath !== "string" ||
    !storagePath.trim() ||
    storagePath.startsWith("/") ||
    storagePath.includes("\\") ||
    storagePath.split("/").length !== 2 ||
    storagePath
      .split("/")
      .some((part) => !part || part === "." || part === "..")
  ) {
    throw new Error("Invalid document storage path.");
  }
}

function throwStorageError(action, error) {
  const message = error?.message || "Unknown storage error.";
  throw new Error(`Document ${action} failed: ${message}`);
}

export async function uploadDocumentFile({ file }) {
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new Error("A valid file is required.");
  }

  if (!file.name || !Number.isFinite(file.size) || file.size <= 0) {
    throw new Error("The uploaded file is empty or invalid.");
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("The maximum document file size is 20 MB.");
  }

  const originalFilename = String(file.name);
  const safeFilename = sanitizeFilename(originalFilename);
  const storagePath = `documents/${randomUUID()}-${safeFilename}`;
  const mimeType = file.type || "application/octet-stream";

  let fileBuffer;

  try {
    fileBuffer = Buffer.from(await file.arrayBuffer());
  } catch {
    throw new Error("Unable to read the uploaded file.");
  }

  const { error } = await supabaseAdmin.storage
    .from(BUCKET_NAME)
    .upload(storagePath, fileBuffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (error) {
    throwStorageError("upload", error);
  }

  return {
    storagePath,
    originalFilename,
    mimeType,
    sizeBytes: file.size,
  };
}

export async function createDocumentSignedUrl(
  storagePath,
  downloadFilename = false
) {
  validateStoragePath(storagePath);

  const { data, error } = await supabaseAdmin.storage
    .from(BUCKET_NAME)
    .createSignedUrl(
      storagePath,
      SIGNED_URL_EXPIRY_SECONDS,
      {
        download: downloadFilename || false,
      }
    );

  if (error) {
    throwStorageError("download link generation", error);
  }

  if (!data?.signedUrl) {
    throw new Error("Unable to generate the document download link.");
  }

  return data.signedUrl;
}

export async function deleteDocumentFile(storagePath) {
  validateStoragePath(storagePath);

  const { error } = await supabaseAdmin.storage
    .from(BUCKET_NAME)
    .remove([storagePath]);

  if (error) {
    throwStorageError("deletion", error);
  }

  return true;
}
