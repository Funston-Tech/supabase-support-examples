import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const casesDirectory = fileURLToPath(new URL("../support/cases/", import.meta.url));
const expectedIds = [
  "auth-user-migration",
  "password-reset",
  "disk-io-budget-exhausted",
  "edge-function-546",
  "egress-usage",
  "lovable-cloud-or-own-project",
  "no-exposed-schemas",
  "sql-connection-timeout",
  "denied-storage-upload",
  "unhealthy-services",
];
const expectedFiles = expectedIds.map(
  (id, index) => `${String(index + 1).padStart(2, "0")}-${id}.json`,
);
const evidenceKinds = ["config", "metrics", "log"];
const errors = [];

function check(condition, message) {
  if (!condition) errors.push(message);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function checkReadOnlyStatement(statement, label) {
  if (statement === undefined) return;
  check(isNonEmptyString(statement), `${label}: statement must be a non-empty string`);
  if (!isNonEmptyString(statement)) return;

  const normalized = statement.trim();
  const allowedStart = /^(SELECT\b|SHOW\b|supabase status$|pg_isready\b)/i;
  check(
    allowedStart.test(normalized),
    `${label}: only SELECT, SHOW, supabase status, or pg_isready is allowed`,
  );

  if (/^(SELECT|SHOW)\b/i.test(normalized)) {
    const mutatingKeyword =
      /\b(alter|analyze|call|copy|create|delete|do|drop|grant|insert|merge|refresh|replace|revoke|set|truncate|update|vacuum)\b/i;
    check(!mutatingKeyword.test(normalized), `${label}: mutating SQL is not allowed`);
  }
}

const files = (await readdir(casesDirectory)).filter((file) => file.endsWith(".json")).sort();
check(
  JSON.stringify(files) === JSON.stringify(expectedFiles),
  `support/cases must contain exactly: ${expectedFiles.join(", ")}`,
);

let evidenceCount = 0;
let diagnosticCount = 0;
const seenIds = new Set();
const seenOrders = new Set();

for (const [index, file] of files.entries()) {
  const label = `support/cases/${file}`;
  let fixture;

  try {
    const raw = await readFile(new URL(file, new URL("../support/cases/", import.meta.url)), "utf8");
    check(!/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\./.test(raw), `${label}: JWT-like value found`);
    check(!/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(raw), `${label}: private key found`);
    check(
      !/postgres(?:ql)?:\/\/[^<\s"']+:[^<\s"']+@/i.test(raw),
      `${label}: embedded database password found`,
    );
    check(
      !/https:\/\/[a-z0-9]{20}\.supabase\.co/i.test(raw),
      `${label}: use a placeholder instead of a concrete hosted project`,
    );
    fixture = JSON.parse(raw);
  } catch (error) {
    errors.push(`${label}: invalid JSON (${error.message})`);
    continue;
  }

  const expectedId = expectedIds[index];
  check(fixture.id === expectedId, `${label}: id must be ${expectedId}`);
  check(fixture.order === index + 1, `${label}: order must be ${index + 1}`);
  check(fixture.synthetic === true, `${label}: synthetic must be true`);
  check(isNonEmptyString(fixture.title), `${label}: title is required`);
  check(isNonEmptyString(fixture.area), `${label}: area is required`);
  check(
    isNonEmptyString(fixture.symptom) && fixture.symptom.length >= 30 && fixture.symptom.length <= 300,
    `${label}: symptom must contain 30–300 characters`,
  );

  check(!seenIds.has(fixture.id), `${label}: duplicate id ${fixture.id}`);
  check(!seenOrders.has(fixture.order), `${label}: duplicate order ${fixture.order}`);
  seenIds.add(fixture.id);
  seenOrders.add(fixture.order);

  check(Array.isArray(fixture.evidence), `${label}: evidence must be an array`);
  if (Array.isArray(fixture.evidence)) {
    evidenceCount += fixture.evidence.length;
    check(fixture.evidence.length === 3, `${label}: exactly three evidence items are required`);
    check(
      JSON.stringify(fixture.evidence.map((item) => item.kind).sort()) ===
        JSON.stringify([...evidenceKinds].sort()),
      `${label}: evidence must include config, metrics, and log`,
    );

    for (const [evidenceIndex, item] of fixture.evidence.entries()) {
      const evidenceLabel = `${label} evidence[${evidenceIndex}]`;
      check(isNonEmptyString(item.title), `${evidenceLabel}: title is required`);
      check(
        isNonEmptyString(item.content) && item.content.length >= 40,
        `${evidenceLabel}: realistic redacted content is required`,
      );
    }
  }

  check(Array.isArray(fixture.diagnostics), `${label}: diagnostics must be an array`);
  if (Array.isArray(fixture.diagnostics)) {
    diagnosticCount += fixture.diagnostics.length;
    check(fixture.diagnostics.length >= 2, `${label}: at least two diagnostics are required`);

    for (const [diagnosticIndex, diagnostic] of fixture.diagnostics.entries()) {
      const diagnosticLabel = `${label} diagnostics[${diagnosticIndex}]`;
      check(isNonEmptyString(diagnostic.title), `${diagnosticLabel}: title is required`);
      check(isNonEmptyString(diagnostic.detail), `${diagnosticLabel}: detail is required`);
      checkReadOnlyStatement(diagnostic.statement, diagnosticLabel);
    }
  }
}

if (errors.length) {
  console.error(`Fixture check failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(
    `Validated ${files.length} synthetic cases, ${evidenceCount} evidence snapshots, and ${diagnosticCount} read-only diagnostics.`,
  );
}
