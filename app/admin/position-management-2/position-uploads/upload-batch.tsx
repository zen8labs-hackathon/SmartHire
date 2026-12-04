import { srcInfo, type Batch, type BatchFile } from "../data";
import { Badge, Icon } from "../ext";
import { countBatchFiles, KIND, KIND_KEYS } from "./upload-results";

export function UploadBatch({
  batch: b,
  files,
  isOpen,
  onToggle,
  onOpenCand,
}: {
  batch: Batch;
  files: BatchFile[];
  isOpen: boolean;
  onToggle: () => void;
  onOpenCand: (file: BatchFile, tab?: string) => void;
}) {
  const [cls, ic] = srcInfo(b.source);
  return (
   <section className="up-batch">
     <button
       type="button"
       className="up-batch__h"
       aria-expanded={isOpen}
        onClick={onToggle}
     >
       <Icon
         name={isOpen ? "chevron-down" : "chevron-right"}
         size={14}
       />
       <span className="up-batch__t">
         <b>{b.at}</b>
         <small>
           {b.by} · {b.files.length} files
         </small>
       </span>
       <span className={"src-chip src--" + cls}>
         <Icon name={ic} size={12} />
         {b.source}
       </span>
       <span className="ad-sp" />
       <span className="up-batch__k">
         {KIND_KEYS.map((k) =>
           countBatchFiles(b, k) ? (
             <Badge
               key={k}
               tone={KIND[k][0] as never}
               icon={KIND[k][1]}
             >
               {KIND[k][2]} {countBatchFiles(b, k)}
             </Badge>
           ) : null,
         )}
       </span>
     </button>
     {isOpen && (
       <div
         className="up-files"
         role="table"
         aria-label={"Files in batch " + b.at}
       >
         <div className="up-row up-row--h" role="row">
           <span>File</span>
           <span>Identified as</span>
           <span>Matched on</span>
           <span>What the system did</span>
           <span>Match</span>
           <span>Handled by</span>
         </div>
         {files.map((f, i) => {
           const [tone, fic, lab] = KIND[f.kind];
           return (
             <div key={i} className="up-row" role="row">
               <span className="up-file">
                 <Icon name="file-text" size={14} />
                 {f.file}
               </span>
               <span className="up-id">
                 <Badge tone={tone as never} icon={fic}>
                   {lab}
                 </Badge>
                 {f.cand && (
                   <button
                     type="button"
                     className="up-link"
                     onClick={() => onOpenCand(f)}
                   >
                     {f.cand}
                   </button>
                 )}
                 {f.since && (
                   <small>
                     since {f.since} ·{" "}
                     <button
                       type="button"
                       className="up-link"
                       onClick={() => onOpenCand(f, "history")}
                     >
                       View history
                     </button>
                   </small>
                 )}
               </span>
               <span className="shx-small">
                 {f.matched || "—"}
               </span>
               <span className="up-did">{f.did}</span>
               <span>
                 {f.score != null ? (
                   <span className="sh-num up-score">
                     {f.prev != null && (
                       <>
                         <s>{f.prev}</s>
                         <Icon name="arrow-right" size={12} />
                       </>
                     )}
                     {f.score}
                   </span>
                 ) : (
                   <span className="shx-small">—</span>
                 )}
               </span>
               <span className="shx-small">
                 {f.handled || "—"}
               </span>
             </div>
           );
         })}
       </div>
     )}
   </section>
  );
}
