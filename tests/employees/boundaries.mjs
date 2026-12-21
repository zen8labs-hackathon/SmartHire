// This browser suite never connects to SmartHire or sends a real deletion.
const state = window.scenario;
export const useToast = () => ({
  success: message => state.messages.push(["success", message]),
  error: message => state.messages.push(["error", message]),
});
export const useRouter = () => ({
  replace(url) {
    state.calls.push(url);
    window.openSlide(url);
  },
  refresh() {
    state.refreshes++;
    window.syncRows();
  },
});

export async function deleteEmployee(id) {
  state.calls.push(id);
  const status = state.results.shift();
  if (status === "pending") await new Promise(resolve => { window.finishDelete = resolve; });
  if (status === "throw") throw new Error("Network unavailable");
  if (status === "error") return { status, message: "Not authorized" };
  state.deleted = id;
  if (status === "not_found") return { status, message: "Employee already removed" };
  window.syncRows();
  return { status: "deleted", message: "User account deleted successfully." };
}

export const saveEmploymentType = () => { throw new Error("Unexpected profile update"); };
const Image = "img";
export default Image;
