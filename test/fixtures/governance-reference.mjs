// Independently calculated fixture; do not generate the expected rows from app code.
export const asOf = "2026-01-01";
const heading = [
  "Number",
  "Name",
  "Email",
  "Unit",
  "Role",
  "Start Date",
  "Declaration",
  "Profile",
  "CE Check",
  "Welcome",
  "Safeguarding",
  "Safeguarding Expiry",
  "Safety",
  "Safety Expiry",
  "DBS Status",
  "References",
  "Growing Roots Learning",
  "Trustee Check",
  "Creating Inclusion",
  "Data Protection in Scouts",
  "Who We Are and What We Do",
  "Delivering a Great Programme",
  "Being a Trustee in Scouts",
  "Leading Scout Volunteers",
  "First Response",
  "First Response Expiry",
  "Disclosure",
  "DBS Expiry",
];
function source(number, name, email, unit, role, start, entries) {
  const cells = [number, name, email, unit, role, start];
  return [
    ...cells,
    ...heading
      .slice(cells.length)
      .map((col) =>
        Object.hasOwn(entries, col)
          ? entries[col]
          : col.endsWith("Expiry") || col === "DBS Status"
            ? ""
            : "✔",
      ),
  ];
}
export const input = [
  heading,
  source(
    "902",
    "Alex Example",
    "alex.two@example.org",
    "Birch",
    "Helper",
    "01/12/2025",
    {
      Profile: "❌",
    },
  ),
  source(
    "901",
    "Alex Example",
    "alex.one@example.org",
    "Alder",
    "Helper",
    "01/12/2025",
    {
      Declaration: "❌",
    },
  ),
  source(
    "703",
    "Cameron Example",
    "cam@example.org",
    "Rowan Scout Group",
    "Trustee",
    "02/12/2025",
    {
      Declaration: "❌",
      Safety: "⚡",
      "Safety Expiry": "03/04/2026",
      Disclosure: "✅",
      "DBS Expiry": "03/07/2026",
    },
  ),
  source(
    "703",
    "Cameron Example",
    "cam@example.org",
    "Rowan",
    "Team Member",
    "01/01/2022",
    {
      Declaration: "❌",
      Safety: "✅",
      "Safety Expiry": "03/04/2026",
      Disclosure: "✅",
      "DBS Expiry": "03/07/2026",
    },
  ),
  source(
    "401",
    "Ash Example",
    "ash@example.org",
    "Elm",
    "Trustee",
    "02/12/2025",
    {
      Disclosure: "",
      "DBS Expiry": "03/07/2026",
    },
  ),
  source(
    "501",
    "Sky Example",
    "sky@example.org",
    "Pine",
    "Trustee",
    "02/12/2025",
    {
      Disclosure: "✅",
      "DBS Expiry": "31/02/2026",
      "DBS Status": "Requested",
    },
  ),
  source(
    "601",
    "Robin Example",
    "robin@example.org",
    "Oak",
    "Trustee",
    "02/12/2025",
    {
      Disclosure: "✅",
      "DBS Expiry": "03/07/2026",
      "DBS Status": "Requested",
    },
  ),
  source(
    "601",
    "Robin Example",
    "robin@example.org",
    "Oak",
    "Helper",
    "03/12/2025",
    {
      Disclosure: "✅",
      "DBS Expiry": "04/07/2026",
      "DBS Status": "Requested",
    },
  ),
];
export const clipboardHtml =
  '<table><thead><tr><th colspan="' +
  heading.length +
  '">Synthetic Scouts report</th></tr>' +
  "<tr>" +
  heading.map((col) => "<th>" + col + "</th>").join("") +
  "</tr></thead><tbody>" +
  input
    .slice(1)
    .map(
      (row) =>
        "<tr>" + row.map((cell) => "<td>" + cell + "</td>").join("") + "</tr>",
    )
    .join("") +
  "</tbody></table>";

export const columns = [
  "Requirement",
  "Source column",
  "Window Ordering",
  "Due Window",
  "Single Unit",
  "Name",
  "Email",
  "Days until Due",
  "Due Date",
  "How far away",
  "Governance type",
];
export const expected = [
  [
    "Declaration",
    "Declaration",
    "0",
    "Overdue",
    "Alder",
    "Alex Example",
    "alex.one@example.org",
    "-1",
    "2025-12-31",
    "1 day ago",
    "Initial",
  ],
  [
    "Volunteer Profile",
    "Profile",
    "0",
    "Overdue",
    "Birch",
    "Alex Example",
    "alex.two@example.org",
    "-1",
    "2025-12-31",
    "1 day ago",
    "Initial",
  ],
  [
    "Declaration",
    "Declaration",
    "1",
    "Within the month",
    "Rowan",
    "Cameron Example",
    "cam@example.org",
    "0",
    "2026-01-01",
    "Today",
    "Initial",
  ],
  [
    "Safety",
    "Safety Expiry",
    "2",
    "Within the quarter",
    "Rowan",
    "Cameron Example",
    "cam@example.org",
    "92",
    "2026-04-03",
    "92 days away",
    "Renewal",
  ],
  [
    "DBS renewal",
    "DBS Expiry",
    "3",
    "Within half a year",
    "Rowan",
    "Cameron Example",
    "cam@example.org",
    "183",
    "2026-07-03",
    "183 days away",
    "Renewal",
  ],
];
export const colors = ["red", "red", "orange", "orange", "green"];
export const expectedReview = [
  ["Ash Example", "DBS request", "Applicability could not be established."],
  [
    "Ash Example",
    "DBS renewal",
    "Requirement evidence could not be interpreted.",
  ],
  ["Sky Example", "DBS renewal", "Missing or invalid due date."],
  ["Robin Example", "DBS renewal", "Conflicting evidence across roles."],
];
