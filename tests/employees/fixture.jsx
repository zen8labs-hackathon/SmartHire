import { createRoot } from "react-dom/client";
import { EmployeesDirectory } from "../../app/admin/employees/employees-directory";
import { SlideDeck } from "../../app/employees/details/slide-deck";

const backend = { id: "be", name: "Backend" };
const design = { id: "ux", name: "Design" };
const chapters = [backend, design];
const employees = [
  ["An", "Recruiter", backend, "Full-time", true],
  ["Binh", "Employees", backend, "Intern"],
  ["Chi", "Employees", design, "Intern"],
  ["Dao", "Recruiter", backend, "Intern"],
  ["Ha", "HR", design, "Full-time"],
  ["Nam", "Admin"],
  ["Mai", "Employees"],
  ["Lan", "HR"],
  ["Son", "Admin", backend, "Full-time"],
].map(([username, role, chapter, employmentType, chapterHead]) => ({
  id: username.toLowerCase(), email: username + "@example.test",
  username, role, chapter, employmentType, chapterHead, addedDate: "2025-01-02",
}));

const root = createRoot(document.getElementById("root"));
const { viewer, empty } = window.scenario;
const account = employees.find(person => person.username === viewer);
let people = empty ? [] : employees;

function render() {
  root.render(
    <EmployeesDirectory
      hasLocalSlides={window.scenario.hasLocalSlides}
      data={{ employees: people, chapters }}
      currentUserId={account.id}
      canManageEmployees={["Admin", "HR"].includes(account.role)}
    />,
  );
}

// Simulate new server props on revalidation or router.refresh(), preserving local UI state.
window.syncRows = () => {
  people = people.filter(person => person.id !== window.scenario.deleted);
  render();
};
if (window.scenario.details) {
  const slides = employees.map(({ id, username }) => ({ id, username, href: "/employees/details?id=" + id }));
  window.openSlide = url => {
    const index = slides.findIndex(slide => slide.href === url);
    const position = { index: index + 1, count: slides.length, previous: slides[index - 1]?.href, next: slides[index + 1]?.href };
    const employee = slides[index];
    const person = employee.id === "binh" ? window.scenario.details : {
      ...window.scenario.details, ...employee, email: employee.id + "@example.test",
    };
    root.render(<SlideDeck person={person} position={position} slides={slides} />);
  };
  window.openSlide(slides[1].href);
} else {
  render();
}
