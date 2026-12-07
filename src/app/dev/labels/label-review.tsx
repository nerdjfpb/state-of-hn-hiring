"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  AI_SIGNALS,
  AI_TOOL_USE,
  CONTACT_TYPES,
  EMPLOYMENT_TYPES,
  FUNDING_STAGES,
  INDUSTRIES,
  REMOTE_SCOPES,
  ROLE_FAMILIES,
  SALARY_PERIODS,
  SENIORITY_LEVELS,
  VISA_SPONSORSHIP,
  WORK_MODES,
  postExtractionSchema,
  type PostExtraction,
  type RoleExtraction,
} from "@/lib/extraction/schema";
import { formatPath } from "@/lib/eval/format-path";
import { emptyRole, nonJobPost, type ReviewCase, type ReviewData } from "@/lib/eval/review";
import { saveCase } from "./actions";
import { Checkbox, Chips, Field, NumberInput, Section, Select, Tags, TextInput, readable } from "./fields";

interface Draft {
  expected: PostExtraction;
  notesText: string; // one judgement call per line
}

interface Message {
  kind: "ok" | "error";
  lines: string[];
}

const PERIOD_OPTIONS = [...SALARY_PERIODS, "not_stated"] as const;
const upper = (value: string) => value.toUpperCase();

function draftFor(item: ReviewCase | null): Draft | null {
  return item?.expected ? { expected: item.expected, notesText: item.notes.join("\n") } : null;
}

/** The name in the list. A draft that is still hidden shows only its number, so the list gives nothing away. */
function caseName(item: ReviewCase, labelHidden: boolean): string {
  if (!item.expected || labelHidden) return `Post ${item.id}`;
  if (!item.expected.is_job_post) return "Not a job post";
  return item.expected.company.name ?? `Post ${item.id}`;
}

function StatusPill({ status }: { status: ReviewCase["status"] }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
        status === "verified" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
      }`}
    >
      {status}
    </span>
  );
}

export function LabelReview({ data }: { data: ReviewData }) {
  const params = useSearchParams();
  const [cases, setCases] = useState(data.cases);
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const fromUrl = Number(params.get("case"));
    if (data.cases.some((item) => item.id === fromUrl)) return fromUrl;
    return (data.cases.find((item) => item.status === "draft") ?? data.cases[0])?.id ?? null;
  });
  const selected = cases.find((item) => item.id === selectedId) ?? null;
  const [draft, setDraft] = useState<Draft | null>(() => draftFor(selected));
  // Draft labels stay hidden until asked for, so the post is read with a fresh eye.
  const [revealed, setRevealed] = useState<number[]>(() =>
    params.get("reveal") === "1" && selectedId !== null ? [selectedId] : [],
  );
  const [view, setView] = useState<"form" | "json">(params.get("view") === "json" ? "json" : "form");
  const [onlyDrafts, setOnlyDrafts] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  const verifiedCount = cases.filter((item) => item.status === "verified").length;
  const draftCount = cases.length - verifiedCount;
  const dirty =
    selected !== null &&
    draft !== null &&
    (JSON.stringify(draft.expected) !== JSON.stringify(selected.expected) || draft.notesText !== selected.notes.join("\n"));
  const check = draft ? postExtractionSchema.safeParse(draft.expected) : null;
  const issues =
    check && !check.success ? check.error.issues.map((issue) => `${formatPath(issue.path) || "label"}: ${issue.message}`) : [];
  const hidden = selected !== null && selected.status === "draft" && !revealed.includes(selected.id);
  const nextDraft = cases.find((item) => item.status === "draft" && item.id !== selectedId) ?? null;

  /** Every edit goes through here, so a stale "Saved." never sits beside unsaved changes. */
  function change(next: Draft) {
    setDraft(next);
    setMessage(null);
  }

  function open(item: ReviewCase) {
    setSelectedId(item.id);
    setDraft(draftFor(item));
    setMessage(null);
    window.history.replaceState(null, "", `?case=${item.id}`);
  }

  function select(item: ReviewCase) {
    if (item.id === selectedId) return;
    if (dirty && !window.confirm("This label has unsaved changes. Leave without saving?")) return;
    open(item);
  }

  async function save(status: ReviewCase["status"]) {
    if (!selected || !draft) return;
    const notes = draft.notesText
      .split("\n")
      .map((note) => note.trim())
      .filter((note) => note !== "");
    setSaving(true);
    const result = await saveCase({ id: selected.id, expected: draft.expected, status, notes });
    setSaving(false);
    if (!result.ok) {
      setMessage({ kind: "error", lines: result.errors });
      return;
    }
    const saved: ReviewCase = { ...selected, expected: draft.expected, status, notes };
    setCases(cases.map((item) => (item.id === saved.id ? saved : item)));
    if (status === "verified" && selected.status === "draft" && nextDraft) {
      open(nextDraft);
      return;
    }
    setDraft({ expected: draft.expected, notesText: notes.join("\n") });
    const done = status === selected.status ? "Saved." : status === "verified" ? "Saved and marked verified." : "Moved back to draft.";
    setMessage({ kind: "ok", lines: [done] });
  }

  const listed = onlyDrafts ? cases.filter((item) => item.status === "draft") : cases;

  return (
    <div className="flex h-screen flex-col bg-zinc-100 font-sans text-zinc-900">
      <header className="flex h-12 flex-none items-center gap-4 border-b border-zinc-200 bg-white px-4">
        <h1 className="text-sm font-semibold">Label review</h1>
        <span className="font-mono text-xs text-zinc-500">evals/ground-truth.json · schema {data.schemaVersion}</span>
        <div className="ml-auto flex items-center gap-3 text-xs text-zinc-600">
          <span>
            {verifiedCount} of {cases.length} verified
          </span>
          <div className="h-1.5 w-32 overflow-hidden rounded-full bg-zinc-200">
            <div
              className="h-full bg-emerald-500"
              style={{ width: `${cases.length === 0 ? 0 : (verifiedCount / cases.length) * 100}%` }}
            />
          </div>
        </div>
      </header>

      {data.postsError ? (
        <p className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          The posts could not be loaded from the database, so only the labels are shown. {data.postsError}
        </p>
      ) : null}

      <div className="grid min-h-0 flex-1 grid-cols-[220px_minmax(0,1fr)_minmax(0,1.2fr)]">
        <nav className="flex min-h-0 flex-col border-r border-zinc-200 bg-white" aria-label="Posts">
          <div className="flex gap-1 border-b border-zinc-100 p-2 text-xs">
            {[
              { label: `All (${cases.length})`, value: false },
              { label: `To review (${draftCount})`, value: true },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                aria-pressed={onlyDrafts === option.value}
                onClick={() => setOnlyDrafts(option.value)}
                className={`flex-1 rounded-md px-2 py-1 ${
                  onlyDrafts === option.value ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <ol className="min-h-0 flex-1 overflow-y-auto p-1.5">
            {listed.map((item) => {
              // Tags such as "non-job" describe the answer, so a hidden draft shows only how it was picked.
              const labelHidden = item.status === "draft" && !revealed.includes(item.id);
              return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={item.id === selectedId}
                  onClick={() => select(item)}
                  className={`mb-0.5 w-full rounded-md px-2 py-1.5 text-left ${
                    item.id === selectedId ? "bg-blue-50 ring-1 ring-blue-200" : "hover:bg-zinc-50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`size-2 flex-none rounded-full ${item.status === "verified" ? "bg-emerald-500" : "bg-amber-400"}`}
                      aria-hidden
                    />
                    <span className="truncate text-sm font-medium">
                      {cases.indexOf(item) + 1}. {caseName(item, labelHidden)}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate pl-4 text-[11px] text-zinc-500">
                    {item.threadMonth} · {item.split === "holdout" ? "held out · " : ""}
                    {labelHidden ? item.tags[0] : item.tags.join(", ")}
                  </div>
                </button>
              </li>
              );
            })}
            {listed.length === 0 ? <li className="p-3 text-xs text-zinc-500">Nothing left to review.</li> : null}
          </ol>
        </nav>

        {selected ? (
          <>
            <article className="flex min-h-0 flex-col border-r border-zinc-200 bg-white">
              <header className="flex flex-none flex-wrap items-center gap-x-3 gap-y-1 border-b border-zinc-100 px-4 py-2.5 text-xs text-zinc-500">
                <h2 className="text-sm font-semibold text-zinc-900">The post</h2>
                <span className="font-mono">#{selected.id}</span>
                <span>{selected.threadMonth}</span>
                {selected.author ? <span>by {selected.author}</span> : null}
                <a
                  className="ml-auto text-blue-700 underline-offset-2 hover:underline"
                  href={selected.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open on Hacker News
                </a>
              </header>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                {selected.text === null ? (
                  <p className="text-sm text-zinc-500">The text of this post is not available. Open it on Hacker News.</p>
                ) : (
                  <pre className="whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed text-zinc-800">
                    {selected.text}
                  </pre>
                )}
              </div>
            </article>

            <div className="flex min-h-0 flex-col">
              <header className="flex flex-none items-center gap-3 border-b border-zinc-200 bg-white px-4 py-2">
                <h2 className="text-sm font-semibold">The label</h2>
                <StatusPill status={selected.status} />
                {dirty ? <span className="text-xs text-amber-700">unsaved changes</span> : null}
                <div className="ml-auto flex rounded-md border border-zinc-300 text-xs">
                  {(["form", "json"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={view === option}
                      onClick={() => setView(option)}
                      className={`px-3 py-1 first:rounded-l-[5px] last:rounded-r-[5px] ${
                        view === option ? "bg-zinc-900 text-white" : "bg-white text-zinc-600 hover:bg-zinc-50"
                      }`}
                    >
                      {option === "form" ? "Form" : "JSON"}
                    </button>
                  ))}
                </div>
              </header>

              {issues.length > 0 && !hidden ? (
                <div role="alert" className="flex-none border-b border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-900">
                  <p className="font-medium">Fix before saving:</p>
                  <ul className="mt-1 list-disc pl-5 font-mono text-xs">
                    {issues.map((issue) => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                {draft === null ? (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                    <p className="font-medium">The saved label is not valid, so it cannot be edited here.</p>
                    <p className="mt-1">Fix it in evals/ground-truth.json, then reload.</p>
                    <ul className="mt-2 list-disc pl-5 font-mono text-xs">
                      {selected.problems.map((problem) => (
                        <li key={problem}>{problem}</li>
                      ))}
                    </ul>
                  </div>
                ) : hidden ? (
                  <div className="mx-auto mt-16 max-w-sm rounded-lg border border-zinc-200 bg-white p-6 text-center">
                    <p className="text-sm font-semibold">Read the post first</p>
                    <p className="mt-2 text-sm text-zinc-600">
                      The draft label is hidden so it does not steer your reading. Decide what you expect, then compare.
                    </p>
                    <button
                      type="button"
                      onClick={() => setRevealed([...revealed, selected.id])}
                      className="mt-4 rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
                    >
                      Show the draft label
                    </button>
                  </div>
                ) : view === "json" ? (
                  <pre className="overflow-x-auto rounded-lg border border-zinc-200 bg-white p-4 font-mono text-xs leading-relaxed text-zinc-800">
                    {JSON.stringify(draft.expected, null, 2)}
                  </pre>
                ) : (
                  <div className="space-y-4">
                    <NotesEditor
                      key={selected.id}
                      notesText={draft.notesText}
                      onChange={(notesText) => change({ ...draft, notesText })}
                    />
                    <PostFields expected={draft.expected} onChange={(expected) => change({ ...draft, expected })} />
                  </div>
                )}
              </div>

              {draft !== null && !hidden ? (
                <footer className="flex flex-none flex-wrap items-center gap-2 border-t border-zinc-200 bg-white px-4 py-2.5">
                  {selected.status === "draft" ? (
                    <button
                      type="button"
                      disabled={saving || issues.length > 0}
                      onClick={() => save("verified")}
                      className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
                    >
                      Save and mark verified
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={saving || !dirty || issues.length > 0}
                    onClick={() => save(selected.status)}
                    className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-zinc-50 disabled:opacity-40"
                  >
                    {saving ? "Saving…" : "Save"}
                  </button>
                  {selected.status === "verified" ? (
                    <button
                      type="button"
                      disabled={saving || issues.length > 0}
                      onClick={() => save("draft")}
                      className="rounded-md px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 disabled:opacity-40"
                    >
                      Move back to draft
                    </button>
                  ) : null}
                  {message ? (
                    <span role="status" className={`text-xs ${message.kind === "ok" ? "text-emerald-700" : "text-red-700"}`}>
                      {message.lines.join(" · ")}
                    </span>
                  ) : null}
                  {nextDraft ? (
                    <button
                      type="button"
                      onClick={() => select(nextDraft)}
                      className="ml-auto rounded-md px-3 py-1.5 text-sm text-blue-700 hover:bg-blue-50"
                    >
                      Next to review →
                    </button>
                  ) : null}
                </footer>
              ) : null}
            </div>
          </>
        ) : (
          <p className="col-span-2 p-6 text-sm text-zinc-500">There are no posts in the eval set yet.</p>
        )}
      </div>
    </div>
  );
}

function NotesEditor({ notesText, onChange }: { notesText: string; onChange: (notesText: string) => void }) {
  const [editing, setEditing] = useState(false);
  const notes = notesText.split("\n").filter((note) => note.trim() !== "");
  return (
    <Section
      title="Judgement calls in this label"
      aside={
        <button type="button" className="text-xs text-blue-700 hover:underline" onClick={() => setEditing(!editing)}>
          {editing ? "Done" : "Edit notes"}
        </button>
      }
    >
      {editing ? (
        <Field label="One note per line">
          <textarea
            aria-label="Notes, one per line"
            className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            rows={Math.max(4, notes.length + 2)}
            value={notesText}
            onChange={(event) => onChange(event.target.value)}
          />
        </Field>
      ) : notes.length === 0 ? (
        <p className="text-sm text-zinc-500">No notes.</p>
      ) : (
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-zinc-700">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function PostFields({ expected, onChange }: { expected: PostExtraction; onChange: (expected: PostExtraction) => void }) {
  const company = expected.company;
  const setCompany = (patch: Partial<PostExtraction["company"]>) => onChange({ ...expected, company: { ...company, ...patch } });
  const setRoles = (roles: RoleExtraction[]) => onChange({ ...expected, roles });

  return (
    <>
      <Section title="Post">
        <Checkbox
          label="This is a job post"
          checked={expected.is_job_post}
          // A comment that is not a job post has no company and no roles, so the rest is cleared.
          onChange={(isJob) => onChange(isJob ? { ...expected, is_job_post: true, roles: [emptyRole()] } : nonJobPost())}
        />
        {expected.is_job_post ? null : (
          <p className="text-sm text-zinc-500">Questions, meta comments and people looking for work. Everything else stays empty.</p>
        )}
      </Section>

      {expected.is_job_post ? (
        <>
          <Section title="Company">
            <div className="grid grid-cols-2 gap-4">
              <TextInput label="Name" hint="As written, without the batch or URL." value={company.name} onChange={(name) => setCompany({ name })} />
              <TextInput label="Website" hint="Only if the company's own site is in the post." value={company.url} onChange={(url) => setCompany({ url })} />
            </div>
            <TextInput label="What it does" hint="One line, in your own words. Not scored." value={company.description} onChange={(description) => setCompany({ description })} />
            <div className="grid grid-cols-2 gap-4">
              <Select label="Industry" value={company.industry} options={INDUSTRIES} onChange={(industry) => setCompany({ industry })} />
              <Select
                label="Funding stage"
                hint="“Very early stage” is pre seed."
                value={expected.funding_stage}
                options={FUNDING_STAGES}
                onChange={(funding_stage) => onChange({ ...expected, funding_stage })}
              />
              <TextInput
                label="YC batch"
                hint="Like W22 or S19."
                value={expected.yc_batch}
                transform={upper}
                onChange={(yc_batch) => onChange({ ...expected, yc_batch })}
              />
              <Select
                label="How to apply"
                value={expected.contact_type}
                options={CONTACT_TYPES}
                onChange={(contact_type) => onChange({ ...expected, contact_type })}
              />
              <Select
                label="AI tools at work"
                value={expected.ai_tool_use}
                options={AI_TOOL_USE}
                onChange={(ai_tool_use) => onChange({ ...expected, ai_tool_use })}
              />
            </div>
            <Checkbox
              label="The post says the company is profitable"
              checked={expected.profitable_stated}
              onChange={(profitable_stated) => onChange({ ...expected, profitable_stated })}
            />
            <Tags
              label="Company stack"
              hint="A shared stack line in a post with several roles. With one role, put it on the role."
              values={expected.company_stack}
              onChange={(company_stack) => onChange({ ...expected, company_stack })}
            />
          </Section>

          {expected.roles.map((role, index) => (
            <RoleFields
              key={index}
              role={role}
              index={index}
              count={expected.roles.length}
              onChange={(next) => setRoles(expected.roles.map((item, position) => (position === index ? next : item)))}
              onDuplicate={() => setRoles([...expected.roles.slice(0, index + 1), { ...role }, ...expected.roles.slice(index + 1)])}
              onRemove={() => setRoles(expected.roles.filter((_, position) => position !== index))}
            />
          ))}

          <button
            type="button"
            onClick={() => setRoles([...expected.roles, emptyRole()])}
            className="w-full rounded-lg border border-dashed border-zinc-300 py-2 text-sm text-zinc-600 hover:border-zinc-400 hover:bg-white"
          >
            + Add a role
          </button>
        </>
      ) : null}
    </>
  );
}

function RoleFields({
  role,
  index,
  count,
  onChange,
  onDuplicate,
  onRemove,
}: {
  role: RoleExtraction;
  index: number;
  count: number;
  onChange: (role: RoleExtraction) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  // Long lists start folded, so a nine-role post is still easy to scan.
  const [open, setOpen] = useState(count <= 3);
  const set = (patch: Partial<RoleExtraction>) => onChange({ ...role, ...patch });
  const salary = role.salary;
  const summary = [readable(role.role_family), role.work_modes.join(" / "), salary ? "pay given" : ""].filter(Boolean).join(" · ");

  return (
    <section className="rounded-lg border border-zinc-200 bg-white">
      <header className="flex items-center gap-2 px-4 py-2.5">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className="text-zinc-400" aria-hidden>
            {open ? "▾" : "▸"}
          </span>
          <span className="truncate text-sm font-semibold">
            Role {index + 1} of {count}: {role.title || "untitled"}
          </span>
          {open ? null : <span className="truncate text-xs text-zinc-500">{summary}</span>}
        </button>
        <button type="button" onClick={onDuplicate} className="rounded px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100">
          Duplicate
        </button>
        <button type="button" onClick={onRemove} className="rounded px-2 py-1 text-xs text-red-700 hover:bg-red-50">
          Remove
        </button>
      </header>

      {open ? (
        <div className="space-y-4 border-t border-zinc-100 p-4">
          <div className="grid grid-cols-2 gap-4">
            <TextInput label="Title" hint="Copied as the post writes it." value={role.title} placeholder="required" onChange={(title) => set({ title: title ?? "" })} />
            <Select label="Role family" value={role.role_family} options={ROLE_FAMILIES} onChange={(role_family) => set({ role_family })} />
          </div>
          <Chips
            label="Seniority"
            hint="Every level named or clearly described. None selected means not stated."
            options={SENIORITY_LEVELS}
            values={role.seniority}
            onChange={(seniority) => set({ seniority })}
          />
          <div className="grid grid-cols-2 gap-4">
            <Chips
              label="Employment type"
              hint="Full time when the post names none."
              options={EMPLOYMENT_TYPES}
              values={role.employment_types}
              onChange={(employment_types) => set({ employment_types })}
            />
            <NumberInput label="Minimum years of experience" value={role.years_experience_min} onChange={(years_experience_min) => set({ years_experience_min })} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Chips
              label="Work mode"
              options={WORK_MODES}
              values={role.work_modes}
              onChange={(work_modes) => {
                // Remote scope only exists for remote roles, so it follows the work mode.
                const remote = work_modes.includes("remote");
                set({
                  work_modes,
                  remote_scope: remote ? (role.remote_scope ?? "not_stated") : null,
                  remote_regions: remote ? role.remote_regions : [],
                });
              }}
            />
            <Select label="Visa sponsorship" value={role.visa_sponsorship} options={VISA_SPONSORSHIP} onChange={(visa_sponsorship) => set({ visa_sponsorship })} />
          </div>

          {role.remote_scope !== null ? (
            <div className="grid grid-cols-2 gap-4">
              <Select
                label="Remote scope"
                hint="Worldwide only if the post says so. If it names where the company is, restricted to that country. Otherwise not stated."
                value={role.remote_scope}
                options={REMOTE_SCOPES}
                onChange={(remote_scope) => set({ remote_scope, remote_regions: remote_scope === "restricted" ? role.remote_regions : [] })}
              />
              {role.remote_scope === "restricted" ? (
                <Tags
                  label="Remote allowed from"
                  hint="Country codes (US, CA, GB), EU, or EUROPE, EMEA, LATAM, APAC…"
                  values={role.remote_regions}
                  transform={upper}
                  placeholder="US"
                  onChange={(remote_regions) => set({ remote_regions })}
                />
              ) : null}
            </div>
          ) : null}

          <Field label="Locations" hint="Offices or cities the role is tied to.">
            <div className="space-y-2">
              {role.locations.map((location, position) => (
                <div key={position} className="flex items-center gap-2">
                  <input
                    aria-label={`City ${position + 1}`}
                    className="w-full rounded-md border border-zinc-300 px-2 py-1.5 text-sm outline-none focus:border-blue-500"
                    placeholder="City"
                    value={location.city ?? ""}
                    onChange={(event) =>
                      set({
                        locations: role.locations.map((item, at) => (at === position ? { ...item, city: event.target.value || null } : item)),
                      })
                    }
                  />
                  <input
                    aria-label={`Country code ${position + 1}`}
                    className="w-20 rounded-md border border-zinc-300 px-2 py-1.5 text-sm uppercase outline-none focus:border-blue-500"
                    placeholder="US"
                    maxLength={2}
                    value={location.country ?? ""}
                    onChange={(event) =>
                      set({
                        locations: role.locations.map((item, at) =>
                          at === position ? { ...item, country: event.target.value.toUpperCase() || null } : item,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    aria-label={`Remove location ${position + 1}`}
                    className="rounded px-2 py-1 text-sm text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                    onClick={() => set({ locations: role.locations.filter((_, at) => at !== position) })}
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="text-xs text-blue-700 hover:underline"
                onClick={() => set({ locations: [...role.locations, { city: null, country: null }] })}
              >
                + Add a location
              </button>
            </div>
          </Field>

          <TextInput
            label="Time zone requirement"
            hint="The post's own wording, if it gives one."
            value={role.timezone_requirement}
            onChange={(timezone_requirement) => set({ timezone_requirement })}
          />

          <div className="rounded-md bg-zinc-50 p-3">
            <Checkbox
              label="The post gives the pay"
              checked={salary !== null}
              onChange={(given) => set({ salary: given ? { min: null, max: null, currency: "USD", period: "year" } : null })}
            />
            {salary !== null ? (
              <div className="mt-3 grid grid-cols-4 gap-3">
                <NumberInput label="From" hint="Empty for “up to”." value={salary.min} onChange={(min) => set({ salary: { ...salary, min } })} />
                <NumberInput label="To" hint="Empty for “from”." value={salary.max} onChange={(max) => set({ salary: { ...salary, max } })} />
                <TextInput label="Currency" value={salary.currency} transform={upper} placeholder="USD" onChange={(currency) => set({ salary: { ...salary, currency } })} />
                <Select
                  label="Per"
                  value={salary.period ?? "not_stated"}
                  options={PERIOD_OPTIONS}
                  onChange={(period) => set({ salary: { ...salary, period: period === "not_stated" ? null : period } })}
                />
              </div>
            ) : null}
            <div className="mt-3 flex gap-6">
              <Checkbox label="Equity mentioned" checked={role.equity_mentioned} onChange={(equity_mentioned) => set({ equity_mentioned })} />
              <Checkbox label="Bonus or commission mentioned" checked={role.bonus_mentioned} onChange={(bonus_mentioned) => set({ bonus_mentioned })} />
            </div>
          </div>

          <Tags label="Stack required" hint="Named technologies only. Expand MERN and similar." values={role.stack_required} onChange={(stack_required) => set({ stack_required })} />
          <div className="grid grid-cols-2 gap-4">
            <Tags label="Stack nice to have" values={role.stack_nice_to_have} onChange={(stack_nice_to_have) => set({ stack_nice_to_have })} />
            <Tags
              label="Other nice-to-have skills"
              hint="Bonus extras that are not technologies. Not scored."
              values={role.nice_to_have_skills}
              onChange={(nice_to_have_skills) => set({ nice_to_have_skills })}
            />
          </div>
          <Select
            label="AI signal"
            hint="Applied AI builds with LLMs or agents. Core ML trains models. AI product only: an AI company, a non-AI role."
            value={role.ai_signal}
            options={AI_SIGNALS}
            onChange={(ai_signal) => set({ ai_signal })}
          />
        </div>
      ) : null}
    </section>
  );
}
