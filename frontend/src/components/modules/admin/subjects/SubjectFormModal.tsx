"use client";

import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ClipboardPaste, ListPlus, Loader2, Plus, Trash2 } from "lucide-react";

import Modal from "@/components/modules/admin/Modal";
import { BulkSubjectError, curriculumApi } from "@/lib/curriculum-api";
import type { ComponentType, Subject, SubjectInput } from "@/lib/curriculum-types";
import { parseSubjectList, type SubjectRow } from "@/lib/subject-import";

const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 \-_./]*$/;
const normalize = (code: string) => code.trim().replace(/\s+/g, " ").toUpperCase();
const isFilled = (row: SubjectRow) => row.code.trim() !== "" || row.name.trim() !== "";

const rowSchema = z
  .object({ code: z.string(), name: z.string(), theory: z.boolean(), practical: z.boolean() })
  .superRefine((row, ctx) => {
    if (!isFilled(row)) return; // an empty row is simply ignored

    const code = row.code.trim();
    const name = row.name.trim();
    if (!code) ctx.addIssue({ code: "custom", path: ["code"], message: "Code is required." });
    else if (code.length > 20) ctx.addIssue({ code: "custom", path: ["code"], message: "Max 20 characters." });
    else if (!CODE_PATTERN.test(code)) ctx.addIssue({ code: "custom", path: ["code"], message: "Letters, numbers, spaces and - _ / . only." });

    if (!name) ctx.addIssue({ code: "custom", path: ["name"], message: "Name is required." });
    else if (name.length > 150) ctx.addIssue({ code: "custom", path: ["name"], message: "Max 150 characters." });

    if (!row.theory && !row.practical) {
      ctx.addIssue({ code: "custom", path: ["theory"], message: "Pick theory or practical." });
    }
  });

const schema = z
  .object({ subjects: z.array(rowSchema) })
  .superRefine((data, ctx) => {
    // The same code twice in one batch
    const seen = new Map<string, number>();
    data.subjects.forEach((row, i) => {
      if (!row.code.trim()) return;
      const code = normalize(row.code);
      if (seen.has(code)) {
        ctx.addIssue({ code: "custom", path: ["subjects", i, "code"], message: `Same code as row ${seen.get(code)! + 1}.` });
      } else {
        seen.set(code, i);
      }
    });
  });

type FormData = z.infer<typeof schema>;

const blankRow: SubjectRow = { code: "", name: "", theory: true, practical: false };

const field =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30";
const partLabel =
  "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5";

type Mode = "rows" | "paste";

export default function SubjectFormModal({
  subject,
  onClose,
  onSaved,
}: {
  subject: Subject | null; // null = adding new subjects
  onClose: () => void;
  onSaved: (count: number, isEdit: boolean) => void;
}) {
  const isEdit = subject !== null;
  const [mode, setMode] = useState<Mode>("rows");
  const [formError, setFormError] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [notice, setNotice] = useState<string[]>([]);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      subjects: subject
        ? [{ code: subject.code, name: subject.name, theory: subject.components.includes("THEORY"), practical: subject.components.includes("PRACTICAL") }]
        : [blankRow, blankRow, blankRow],
    },
  });

  const { fields, append, remove, replace } = useFieldArray({ control, name: "subjects" });
  const filledCount = watch("subjects").filter(isFilled).length;

  const addRows = (count: number) => {
    const start = fields.length;
    append(Array.from({ length: count }, () => ({ ...blankRow })), { shouldFocus: false });
    setTimeout(() => setFocus(`subjects.${start}.code`), 0);
  };

  function loadPasted() {
    const { rows, problems } = parseSubjectList(pasteText);
    if (rows.length === 0) {
      setNotice(problems.length > 0 ? problems : ["Nothing to load. Paste at least one line."]);
      return;
    }
    replace(rows);
    setNotice(problems.length > 0 ? [`${rows.length} loaded, ${problems.length} skipped:`, ...problems] : []);
    setMode("rows");
  }

  async function onSubmit(values: FormData) {
    setFormError("");
    const filled = values.subjects.map((row, index) => ({ row, index })).filter(({ row }) => isFilled(row));

    if (filled.length === 0) {
      setFormError(isEdit ? "Code and name are required." : "Add at least one subject.");
      return;
    }

    const toInput = (row: SubjectRow): SubjectInput => {
      const components: ComponentType[] = [];
      if (row.theory) components.push("THEORY");
      if (row.practical) components.push("PRACTICAL");
      return { code: row.code.trim(), name: row.name.trim(), components };
    };

    try {
      if (isEdit) {
        await curriculumApi.updateSubject(subject.id, toInput(filled[0].row));
        onSaved(1, true);
      } else {
        const created = await curriculumApi.createSubjects(filled.map(({ row }) => toInput(row)));
        onSaved(created.length, false);
      }
    } catch (err) {
      if (err instanceof BulkSubjectError) {
        // Show each problem under its own row
        for (const [position, message] of Object.entries(err.rowErrors)) {
          setError(`subjects.${filled[Number(position)].index}.code`, { message });
        }
      }
      setFormError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  const error = (message?: string) => message && <p className="mt-1 text-xs text-red-500">{message}</p>;

  return (
    <Modal title={isEdit ? "Edit Subject" : "New Subjects"} onClose={onClose} busy={isSubmitting} wide={!isEdit}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {/* Mode switch (adding only) */}
        {!isEdit && (
          <div className="inline-flex rounded-xl border p-1 text-sm" role="tablist" aria-label="How to add">
            {(
              [
                ["rows", "Add rows", ListPlus],
                ["paste", "Paste from Excel", ClipboardPaste],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={mode === value}
                onClick={() => setMode(value)}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-1.5 font-medium transition ${
                  mode === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>
        )}

        {/* ── Paste mode ── */}
        {!isEdit && mode === "paste" && (
          <div className="space-y-3">
            <div className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">Copy from Excel and paste here</p>
              <p className="mt-1">
                Use three columns: <span className="font-medium text-foreground">Code | Subject name | Parts</span>. Parts can be
                Theory, Practical or Both (leave it empty for theory only). A header row is fine.
              </p>
            </div>
            <textarea
              rows={8}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              aria-label="Pasted subjects"
              spellCheck={false}
              autoFocus
              placeholder={"CMP 201\tData Structures & Algorithms\tBoth\nCMP 202\tDigital Logic\tTheory\nSH 201\tEngineering Mathematics III"}
              className="w-full resize-y rounded-xl border border-border bg-background px-4 py-3 font-mono text-xs outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/30"
            />
            {notice.length > 0 && (
              <ul role="alert" className="space-y-0.5 text-sm text-red-500">
                {notice.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={loadPasted}
                disabled={pasteText.trim() === ""}
                className="rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Load into rows to review
              </button>
            </div>
          </div>
        )}

        {/* ── Rows mode ── */}
        {(isEdit || mode === "rows") && (
          <>
            {!isEdit && notice.length > 0 && (
              <ul className="space-y-0.5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                {notice.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}

            {!isEdit && (
              <div className="hidden gap-3 px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:grid sm:grid-cols-[150px_1fr_auto_auto_36px]">
                <span>Code</span>
                <span>Subject name</span>
                <span className="w-[92px]">Theory</span>
                <span className="w-[108px]">Practical</span>
                <span />
              </div>
            )}

            <div className="space-y-3">
              {fields.map((item, index) => {
                const rowErrors = errors.subjects?.[index];
                return (
                  <div
                    key={item.id}
                    className={`grid items-start gap-3 ${isEdit ? "sm:grid-cols-[150px_1fr]" : "sm:grid-cols-[150px_1fr_auto_auto_36px]"}`}
                  >
                    <div>
                      <input
                        aria-label={`Code, row ${index + 1}`}
                        placeholder="CMP 201"
                        autoFocus={index === 0}
                        {...register(`subjects.${index}.code`)}
                        className={field}
                      />
                      {error(rowErrors?.code?.message)}
                    </div>

                    <div>
                      <input
                        aria-label={`Subject name, row ${index + 1}`}
                        placeholder="Data Structures & Algorithms"
                        {...register(`subjects.${index}.name`)}
                        onKeyDown={(e) => {
                          // Enter jumps to the next row (and adds one after the last row)
                          if (e.key !== "Enter" || isEdit) return;
                          e.preventDefault();
                          if (index === fields.length - 1) addRows(1);
                          else setFocus(`subjects.${index + 1}.code`);
                        }}
                        className={field}
                      />
                      {error(rowErrors?.name?.message)}
                    </div>

                    {isEdit ? (
                      <fieldset className="sm:col-span-2">
                        <legend className="mb-1.5 text-sm font-medium">Parts of this subject</legend>
                        <div className="flex flex-wrap gap-3">
                          <label className={partLabel}>
                            <input type="checkbox" {...register(`subjects.${index}.theory`)} />
                            Theory
                          </label>
                          <label className={partLabel}>
                            <input type="checkbox" {...register(`subjects.${index}.practical`)} />
                            Practical
                          </label>
                        </div>
                        {error(rowErrors?.theory?.message)}
                        <p className="mt-1 text-xs text-muted-foreground">
                          Credit hours for each part are set when the subject is added to a curriculum.
                        </p>
                      </fieldset>
                    ) : (
                      <>
                        <label className={`${partLabel} sm:w-[92px]`}>
                          <input type="checkbox" {...register(`subjects.${index}.theory`)} aria-label={`Theory, row ${index + 1}`} />
                          <span className="sm:hidden">Theory</span>
                          <span className="hidden sm:inline">Yes</span>
                        </label>
                        <div>
                          <label className={`${partLabel} sm:w-[108px]`}>
                            <input type="checkbox" {...register(`subjects.${index}.practical`)} aria-label={`Practical, row ${index + 1}`} />
                            <span className="sm:hidden">Practical</span>
                            <span className="hidden sm:inline">Yes</span>
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() => (fields.length > 1 ? remove(index) : replace([{ ...blankRow }]))}
                          aria-label={`Remove row ${index + 1}`}
                          className="flex h-[42px] w-9 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                        {rowErrors?.theory?.message && (
                          <p className="text-xs text-red-500 sm:col-span-5">{rowErrors.theory.message}</p>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {!isEdit && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => addRows(1)} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition hover:bg-muted">
                  <Plus className="h-4 w-4" />
                  Add row
                </button>
                <button type="button" onClick={() => addRows(5)} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition hover:bg-muted">
                  <Plus className="h-4 w-4" />
                  Add 5 rows
                </button>
                <span className="self-center text-xs text-muted-foreground">
                  Tip: press Enter in the name box to jump to the next row. Empty rows are ignored.
                </span>
              </div>
            )}

            {!isEdit && (
              <p className="text-xs text-muted-foreground">
                Credit hours for each part are set when a subject is added to a curriculum.
              </p>
            )}
          </>
        )}

        {formError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
            {formError}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="text-sm text-muted-foreground">
            {!isEdit && `${filledCount} subject${filledCount === 1 ? "" : "s"} ready`}
          </p>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} disabled={isSubmitting} className="rounded-xl border px-5 py-2.5 text-sm font-medium transition hover:bg-muted disabled:opacity-60">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (!isEdit && mode === "paste")}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? "Save Changes" : filledCount > 1 ? `Create ${filledCount} Subjects` : "Create Subject"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}