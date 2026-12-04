import type { Batch, BatchFile } from "../data";

export const KIND: Record<BatchFile["kind"], [string, string, string]> = {
  new: ["success", "user-plus", "New candidate"],
  existing: ["info", "history", "Existing candidate"],
  dup_job: ["warning", "copy", "Already in this position"],
  same_file: ["warning", "file-check", "Same file"],
  suspected: ["warning", "users", "Possible duplicate"],
  failed: ["danger", "file-x", "Failed"],
  processing: ["info", "loader", "Processing"],
};
export const KIND_KEYS = Object.keys(KIND) as BatchFile["kind"][];

export function countBatchFiles(batch: Batch, kind: string) {
  return batch.files.filter((file) => file.kind === kind).length;
}
