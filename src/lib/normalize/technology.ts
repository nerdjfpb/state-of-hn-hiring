/**
 * Technology aliases: maps the different ways posts write a technology to one
 * canonical name ("Postgres", "postgresql" and "PostgreSQL" are the same thing).
 *
 * Used by the eval scorer, so a correct answer written differently is not marked
 * wrong, and by normalisation (scripts/normalize.ts), which cleans the extracted data.
 *
 * Keys are lower case with single spaces. Add an alias when a real post or a
 * model output shows a spelling that is missing.
 */
const ALIASES: Record<string, string> = {
  // Languages
  js: "JavaScript",
  javascript: "JavaScript",
  ts: "TypeScript",
  typescript: "TypeScript",
  py: "Python",
  python3: "Python",
  golang: "Go",
  "c sharp": "C#",
  csharp: "C#",
  cpp: "C++",
  "objective c": "Objective-C",
  objc: "Objective-C",

  // Front end
  reactjs: "React",
  "react.js": "React",
  nextjs: "Next.js",
  "next js": "Next.js",
  next: "Next.js",
  vuejs: "Vue",
  "vue.js": "Vue",
  angularjs: "Angular",
  sveltekit: "SvelteKit",
  tailwind: "Tailwind CSS",
  tailwindcss: "Tailwind CSS",
  threejs: "Three.js",
  d3: "D3.js",
  d3js: "D3.js",
  "three js": "Three.js",
  "ag-grid": "AG Grid",
  aggrid: "AG Grid",

  // Back end
  node: "Node.js",
  nodejs: "Node.js",
  "node js": "Node.js",
  expressjs: "Express",
  "express.js": "Express",
  nestjs: "NestJS",
  "nest.js": "NestJS",
  rails: "Rails",
  "ruby on rails": "Rails",
  ror: "Rails",
  dotnet: ".NET",
  "asp.net": "ASP.NET",
  "spring boot": "Spring Boot",
  springboot: "Spring Boot",
  fastapi: "FastAPI",
  graphql: "GraphQL",
  grpc: "gRPC",

  // Data stores
  postgres: "PostgreSQL",
  postgresql: "PostgreSQL",
  psql: "PostgreSQL",
  pg: "PostgreSQL",
  mongo: "MongoDB",
  mongodb: "MongoDB",
  mysql: "MySQL",
  mssql: "SQL Server",
  "ms sql": "SQL Server",
  "microsoft sql server": "SQL Server",
  dynamo: "DynamoDB",
  dynamodb: "DynamoDB",
  elastic: "Elasticsearch",
  "elastic search": "Elasticsearch",
  elasticsearch: "Elasticsearch",
  bigquery: "BigQuery",
  "big query": "BigQuery",
  clickhouse: "ClickHouse",
  "apache kafka": "Kafka",
  "apache spark": "Spark",
  pyspark: "Spark",

  // Cloud and infrastructure
  "amazon web services": "AWS",
  gcp: "GCP",
  "google cloud": "GCP",
  "google cloud platform": "GCP",
  "microsoft azure": "Azure",
  k8s: "Kubernetes",
  bpf: "eBPF",
  ebpf: "eBPF",
  kube: "Kubernetes",
  "github actions": "GitHub Actions",
  "ci/cd": "CI/CD",
  cicd: "CI/CD",

  // AI and ML
  pytorch: "PyTorch",
  torch: "PyTorch",
  tensorflow: "TensorFlow",
  "scikit learn": "scikit-learn",
  sklearn: "scikit-learn",
  huggingface: "Hugging Face",
  "hugging face": "Hugging Face",
  langchain: "LangChain",
  llm: "LLMs",
  llms: "LLMs",
  "large language models": "LLMs",

  // AI building blocks: the four that count as technologies (evals/LABELING.md, "Tech stack")
  rag: "RAG",
  "retrieval augmented generation": "RAG",
  "retrieval-augmented generation": "RAG",
  mcp: "MCP",
  "mcp servers": "MCP",
  "mcp server": "MCP",
  "model context protocol": "MCP",
  agents: "AI Agents",
  agent: "AI Agents",
  "ai agents": "AI Agents",
  "ai agent": "AI Agents",
  "llm agents": "AI Agents",
  "autonomous agents": "AI Agents",
  agentic: "AI Agents",
  "agentic ai": "AI Agents",
  "agentic workflows": "AI Agents",
  evals: "Evals",
  eval: "Evals",
  "llm evals": "Evals",
  "ai evals": "Evals",
  "eval suites": "Evals",
  "eval suite": "Evals",
  evaluations: "Evals",

  // Spellings seen in the extracted data (build step 5)
  "huggingface transformers": "Hugging Face Transformers",
  "hf transformers": "Hugging Face Transformers",
  shadcn: "shadcn/ui",
  "shadcn ui": "shadcn/ui",
  argocd: "Argo CD",
  "rest api": "REST",
  "rest apis": "REST",
  restful: "REST",
  "restful api": "REST",
  "restful apis": "REST",
  stimulusjs: "Stimulus",
  "stimulus.js": "Stimulus",
  "drizzle orm": "Drizzle",
  ros2: "ROS 2",
  "openai api": "OpenAI",
  "anthropic api": "Anthropic",
  "nvidia jetson": "Jetson",
  "phoenix liveview": "LiveView",
  "google spanner": "Spanner",
  "cloud spanner": "Spanner",
  "google bigquery": "BigQuery",
  "google kubernetes engine": "GKE",
  "google cloud run": "Cloud Run",
  websocket: "WebSockets",
  "web sockets": "WebSockets",
  wasm: "WebAssembly",
  "web assembly": "WebAssembly",
  html5: "HTML",
  css3: "CSS",
  vue3: "Vue",
  "vue 3": "Vue",
  "nuxt.js": "Nuxt",
  nuxtjs: "Nuxt",
  "gitlab ci": "GitLab CI/CD",
  "elk stack": "ELK",
  // The web server keeps its vendor name: "HTTP Server" alone would say nothing.
  "apache http server": "Apache HTTP Server",
};

function lookupKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/** A vendor name in front of a product: "Amazon S3" and "AWS Lambda" are also written "S3" and "Lambda", and "Apache Kafka" is "Kafka". */
const VENDOR_PREFIX = /^(amazon|aws|apache)\s+(?=\S)/i;

/** The canonical name for a technology, or the trimmed input if no alias is known. */
export function canonicalTechnology(name: string): string {
  const clean = name.trim().replace(/\s+/g, " ");
  const alias = ALIASES[lookupKey(clean)];
  if (alias) return alias;
  // No alias for the full name: try it without the vendor ("Amazon Web Services" has its own alias, so it never gets here).
  const bare = clean.replace(VENDOR_PREFIX, "");
  return ALIASES[lookupKey(bare)] ?? bare;
}

/** A case-insensitive key for comparing two technology names. */
export function technologyKey(name: string): string {
  return canonicalTechnology(name).toLowerCase();
}

/** Words the model sometimes returns as a technology that name no technology. Normalisation drops them. */
const NOT_TECHNOLOGIES = new Set(["cloud", "containers"]);

export function isVagueTechnology(name: string): boolean {
  return NOT_TECHNOLOGIES.has(lookupKey(name));
}

/**
 * A key that ignores case, spaces and punctuation: "Argo CD", "ArgoCD" and
 * "argo-cd" share one. "+" and "#" are kept, so C, C++ and C# stay apart.
 */
export function looseTechnologyKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9+#]/g, "");
}

/**
 * Picks one spelling for names that differ only by case, spaces or punctuation.
 * `counts` holds how often each name occurs, after the alias rules. The most
 * common spelling wins; on a tie, the one that sorts first, so the pick never
 * depends on the order of the input. Returns only the names that change.
 */
export function pickSpellings(counts: Map<string, number>): Map<string, string> {
  const groups = new Map<string, string[]>();
  for (const name of counts.keys()) {
    const key = looseTechnologyKey(name);
    if (key === "") continue;
    groups.set(key, [...(groups.get(key) ?? []), name]);
  }
  const changes = new Map<string, string>();
  for (const names of groups.values()) {
    if (names.length < 2) continue;
    const [winner] = [...names].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || (a < b ? -1 : 1));
    for (const name of names) if (name !== winner) changes.set(name, winner);
  }
  return changes;
}

/**
 * Cleans one list of technology names: alias rules, then the corpus spelling,
 * vague words dropped, repeats dropped. The order of the list is kept.
 */
export function cleanTechnologies(names: string[], spellings: Map<string, string> = new Map()): string[] {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of names) {
    const alias = canonicalTechnology(raw);
    if (alias === "" || isVagueTechnology(alias)) continue;
    const name = spellings.get(alias) ?? alias;
    if (seen.has(name)) continue;
    seen.add(name);
    clean.push(name);
  }
  return clean;
}
