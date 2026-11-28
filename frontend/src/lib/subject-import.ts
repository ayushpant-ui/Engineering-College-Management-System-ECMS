export interface SubjectRow {
  code: string;
  name: string;
  theory: boolean;
  practical: boolean;
}

// "Theory", "T", "Practical", "P", "TP", "Both", "Theory + Practical" ... (empty = theory only)
function parseParts(text: string): Pick<SubjectRow, "theory" | "practical"> {
  const t = text.toLowerCase().replace(/[^a-z]/g, "");
  if (!t) return { theory: true, practical: false };
  if (t === "both" || t === "tp" || t === "pt" || (t.includes("theory") && t.includes("practical"))) {
    return { theory: true, practical: true };
  }
  if (t === "p" || t.startsWith("prac")) return { theory: false, practical: true };
  return { theory: true, practical: false };
}

const PARTS_WORD = /^(t|p|tp|pt|both|theory|practical|theory\s*[+&/]\s*practical|practical\s*[+&/]\s*theory)$/i;

/**
 * Reads lines such as (cells copied from Excel are separated by tabs):
 *   CMP 201 <tab> Data Structures & Algorithms <tab> Theory + Practical
 *   SH 201  <tab> Engineering Mathematics III
 * The third column (parts) is optional. A first line starting with "Code" is treated as a header.
 */
export function parseSubjectList(text: string): { rows: SubjectRow[]; problems: string[] } {
  const rows: SubjectRow[] = [];
  const problems: string[] = [];

  text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "")
    .forEach((line, i) => {
      const delimiter = line.includes("\t") ? "\t" : line.includes(";") ? ";" : ",";
      const cells = line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, "").trim());

      if (i === 0 && /^(subject\s*)?code$/i.test(cells[0])) return; // header row

      const code = cells[0];
      let name: string;
      let partsCell = "";

      if (delimiter === "\t") {
        name = cells[1] ?? "";
        partsCell = cells[2] ?? "";
      } else {
        // Commas can appear inside a name, so only treat the last cell as "parts" when it looks like one
        const rest = cells.slice(1);
        if (rest.length > 1 && PARTS_WORD.test(rest[rest.length - 1])) partsCell = rest.pop()!;
        name = rest.join(", ");
      }

      if (!code || !name) {
        problems.push(`Line ${i + 1}: needs a code and a name`);
        return;
      }
      rows.push({ code, name, ...parseParts(partsCell) });
    });

  return { rows, problems };
}