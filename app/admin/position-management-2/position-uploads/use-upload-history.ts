import * as React from "react";
import type { Batch, BatchFile } from "../data";

export function useUploadHistory(bs: Batch[]) {
  const [fKind, setFKind] = React.useState<string[]>([]);
  const [fBy, setFBy] = React.useState<string[]>([]);
  const [fSrc, setFSrc] = React.useState<string[]>([]);
  const [range, setRange] = React.useState("all");
  const [openB, setOpenB] = React.useState<string[]>(() =>
    bs[0] ? [bs[0].id] : [],
  );
  const inRange = (b: Batch) =>
    range === "all" || (range === "7" ? b.ago <= 7 : b.ago <= 30);
  const fileOk = (f: BatchFile) => !fKind.length || fKind.includes(f.kind);
  const list = bs.filter(
    (b) =>
      inRange(b) &&
      (!fBy.length || fBy.includes(b.by)) &&
      (!fSrc.length || fSrc.includes(b.source)) &&
      b.files.some(fileOk),
  );

  function toggleBatch(id: string, isOpen: boolean) {
    setOpenB((open) => isOpen ? open.filter((item) => item !== id) : [...open, id]);
  }

  return {
    fKind, setFKind, fBy, setFBy, fSrc, setFSrc, range, setRange, openB, fileOk, list, toggleBatch,
  };
}
