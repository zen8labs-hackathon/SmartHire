"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { EditEmployeeDialog } from "./edit-employee-dialog";

export function AddEmployeeButton({
  chapters,
  viewerIsAdmin,
  viewerId,
}: {
  chapters: { id: string; name: string }[];
  viewerIsAdmin: boolean;
  viewerId: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="sh-btn sh-btn--primary" onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden="true" />
        Add employee
      </button>
      {open && (
        <EditEmployeeDialog
          record={null}
          changes={[]}
          chapters={chapters}
          viewerIsAdmin={viewerIsAdmin}
          viewerId={viewerId}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
