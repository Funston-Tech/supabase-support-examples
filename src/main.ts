import "./style.css";
import { supportCases, type SupportCase } from "./cases";
import { getLocalSupabase, hasLocalKey } from "./lib/supabase";

const app = document.querySelector<HTMLDivElement>("#app");

if (!app) {
  throw new Error("App root was not found.");
}

const escapeHtml = (value: string | number): string =>
  String(value).replace(/[&<>'"]/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;",
    };
    return entities[character];
  });

app.innerHTML = `
  <header class="topbar">
    <div class="brand">
      <span class="brand-mark" aria-hidden="true">LS</span>
      <div>
        <p class="eyebrow">Supabase on localhost</p>
        <h1>Local Support Desk</h1>
      </div>
    </div>
    <span class="synthetic-badge"><span></span> Synthetic fixtures only</span>
  </header>

  <main class="workspace">
    <aside class="sidebar" aria-label="Support case navigation">
      <label class="search-label" for="case-search">Find a case</label>
      <input id="case-search" class="search" type="search" placeholder="Search title or topic" autocomplete="off" />
      <p class="case-count" id="case-count"></p>
      <nav id="case-list" class="case-list"></nav>

      <section class="connection-card" aria-labelledby="connection-title">
        <div class="connection-heading">
          <span class="connection-dot" aria-hidden="true"></span>
          <h2 id="connection-title">Local Supabase</h2>
        </div>
        <p>Optionally read one synthetic status row through your loopback API.</p>
        <button id="connection-check" type="button">Run read-only check</button>
        <p id="connection-status" class="connection-status" role="status">
          ${hasLocalKey ? "Ready. No request has been made." : "Add the local publishable key to .env.local to enable the check."}
        </p>
      </section>
    </aside>

    <article id="case-detail" class="case-detail" aria-live="polite"></article>
  </main>
`;

const caseList = document.querySelector<HTMLElement>("#case-list")!;
const caseCount = document.querySelector<HTMLParagraphElement>("#case-count")!;
const caseDetail = document.querySelector<HTMLElement>("#case-detail")!;
const search = document.querySelector<HTMLInputElement>("#case-search")!;
const checkButton = document.querySelector<HTMLButtonElement>("#connection-check")!;
const connectionStatus = document.querySelector<HTMLParagraphElement>("#connection-status")!;

let selectedId = supportCases[0]?.id ?? "";
let visibleCases = [...supportCases];

function renderCaseList(): void {
  caseCount.textContent = `${visibleCases.length} of ${supportCases.length} cases`;
  caseList.innerHTML = visibleCases.length
    ? visibleCases
        .map(
          (supportCase) => `
            <button class="case-link ${supportCase.id === selectedId ? "active" : ""}" 
              type="button" data-case-id="${escapeHtml(supportCase.id)}"
              aria-current="${supportCase.id === selectedId ? "true" : "false"}">
              <span class="case-number">${String(supportCase.order).padStart(2, "0")}</span>
              <span>
                <strong>${escapeHtml(supportCase.title)}</strong>
                <small>${escapeHtml(supportCase.area)}</small>
              </span>
            </button>
          `,
        )
        .join("")
    : `<p class="empty-list">No cases match this search.</p>`;
}

function renderCase(supportCase: SupportCase): void {
  caseDetail.innerHTML = `
    <div class="case-header">
      <div class="case-meta">
        <span>Case ${String(supportCase.order).padStart(2, "0")}</span>
        <span>${escapeHtml(supportCase.area)}</span>
        <span>Synthetic</span>
      </div>
      <h2>${escapeHtml(supportCase.title)}</h2>
      <div class="symptom">
        <h3>User symptom</h3>
        <p>${escapeHtml(supportCase.symptom)}</p>
      </div>
    </div>

    <section class="detail-section" aria-labelledby="evidence-heading">
      <div class="section-heading">
        <p class="eyebrow">Redacted snapshots</p>
        <h3 id="evidence-heading">Evidence</h3>
      </div>
      <div class="evidence-grid">
        ${supportCase.evidence
          .map(
            (item) => `
              <section class="evidence-card">
                <div class="evidence-title">
                  <span class="evidence-kind">${escapeHtml(item.kind)}</span>
                  <h4>${escapeHtml(item.title)}</h4>
                </div>
                <pre><code>${escapeHtml(item.content)}</code></pre>
              </section>
            `,
          )
          .join("")}
      </div>
    </section>

    <section class="detail-section diagnostics" aria-labelledby="diagnostics-heading">
      <div class="section-heading">
        <p class="eyebrow">Inspection only</p>
        <h3 id="diagnostics-heading">Read-only diagnostics</h3>
      </div>
      <ol class="diagnostic-list">
        ${supportCase.diagnostics
          .map(
            (diagnostic) => `
              <li>
                <div>
                  <h4>${escapeHtml(diagnostic.title)}</h4>
                  <p>${escapeHtml(diagnostic.detail)}</p>
                  ${diagnostic.statement ? `<pre><code>${escapeHtml(diagnostic.statement)}</code></pre>` : ""}
                </div>
              </li>
            `,
          )
          .join("")}
      </ol>
      <p class="safety-note">Review these examples in a synthetic workspace. Statements are not executed by this app.</p>
    </section>
  `;
}

function selectCase(id: string): void {
  const supportCase = supportCases.find((item) => item.id === id);
  if (!supportCase) return;
  selectedId = id;
  renderCaseList();
  renderCase(supportCase);
}

caseList.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
    "button[data-case-id]",
  );
  if (button?.dataset.caseId) selectCase(button.dataset.caseId);
});

search.addEventListener("input", () => {
  const query = search.value.trim().toLowerCase();
  visibleCases = supportCases.filter((supportCase) =>
    `${supportCase.title} ${supportCase.area} ${supportCase.symptom}`
      .toLowerCase()
      .includes(query),
  );
  renderCaseList();
});

checkButton.disabled = !hasLocalKey;
checkButton.addEventListener("click", async () => {
  checkButton.disabled = true;
  connectionStatus.textContent = "Reading the synthetic status row…";

  try {
    const supabase = getLocalSupabase();
    const { data, error } = await supabase
      .schema("support")
      .from("workspace_status")
      .select("label, dataset")
      .eq("id", true)
      .maybeSingle();

    if (error) throw error;
    if (!data || data.dataset !== "synthetic") {
      throw new Error("The expected synthetic status row was not returned.");
    }

    connectionStatus.textContent = `Read-only check passed: ${data.label}.`;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown local error";
    connectionStatus.textContent = `Check failed: ${message}`;
  } finally {
    checkButton.disabled = false;
  }
});

renderCaseList();
if (supportCases[0]) renderCase(supportCases[0]);
