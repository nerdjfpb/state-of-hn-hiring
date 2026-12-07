/**
 * Company names: one key and one spelling for every post of the same company.
 *
 * Posts write a company in many ways ("RINSE", "Rinse", "Mechanize Inc.",
 * "Factory" and "Factory AI"). Two posts are put together when
 *   1. their names are the same once case, spaces, punctuation, a legal form
 *      ("Inc.") and a trailing bracket ("(HRT)") are ignored, or
 *   2. they link to the same company site and one name starts with the other
 *      ("Factory" and "Factory AI", both on factory.ai).
 * One exception keeps two companies with the same name apart:
 *   3. when a name is used with several sites, two sites are one company only if
 *      they differ in the ending alone ("anterior.com", "anterior.app") or one HN
 *      account posted under both. "Runway" on runway.com and "Runway" on
 *      runwayml.com, posted by different accounts, stay two companies.
 * Nothing comes from outside knowledge about a company: only the post's own name, link and account.
 */

/** Legal forms at the end of a name. Words such as "AI" or "Labs" stay: they can tell two companies apart. */
const LEGAL_SUFFIX = /[,\s]+(?:inc|incorporated|llc|l\.l\.c|ltd|limited|gmbh|corp|corporation|plc|pbc|bv|b\.v)\.?$/i;
const TRAILING_BRACKET = /\s*\([^()]*\)\s*$/;

/** Names that stand for "we do not say who we are". Such posts get no company key, so they are never put together. */
const PLACEHOLDER = /\bstealth|^confidential\b|\b(?:unlaunched|undisclosed|unnamed|anonymous)\b|^ai x healthcare startup$/i;

/**
 * Hosts that many companies share: job boards, form and link services, code
 * and site hosting. A link to one of them says nothing about who the company is.
 */
const SHARED_HOSTS = new Set([
  // Job boards and applicant tracking systems
  "ycombinator.com", "workatastartup.com", "lever.co", "greenhouse.io", "ashbyhq.com", "workable.com", "breezy.hr",
  "bamboohr.com", "myworkdayjobs.com", "workday.com", "smartrecruiters.com", "recruitee.com", "teamtailor.com", "jobvite.com",
  "icims.com", "rippling.com", "gusto.com", "wellfound.com", "angel.co", "linkedin.com", "indeed.com", "personio.com",
  "personio.de", "join.com", "dover.com", "paraform.com", "pinpointhq.com", "applytojob.com", "gem.com",
  "welcometothejungle.com", "otta.com", "trinethire.com", "zohorecruit.com", "freshteam.com", "comeet.com", "homerun.co",
  "polymer.co", "getro.com", "jobscore.com", "hnhiring.com", "remoteok.com", "weworkremotely.com", "usajobs.gov",
  "catsone.com", "factorialhr.com", "kula.ai", "notion.site", "notion.so", "careerpuck.com", "jobs.ac.uk", "glassdoor.com",
  // Forms, links and documents
  "google.com", "forms.gle", "goo.gl", "bit.ly", "tinyurl.com", "t.co", "linktr.ee", "typeform.com", "airtable.com",
  "tally.so", "calendly.com", "cal.com", "docsend.com", "dropbox.com", "loom.com", "youtube.com", "youtu.be",
  // Code, writing and social sites
  "github.com", "github.io", "gitlab.com", "medium.com", "substack.com", "twitter.com", "x.com", "facebook.com",
  "crunchbase.com", "wikipedia.org", "apple.com", "play.google.com",
  // Site hosting, where the company is the subdomain
  "vercel.app", "netlify.app", "herokuapp.com", "webflow.io", "pages.dev", "framer.website", "framer.app", "carrd.co",
  "wixsite.com", "squarespace.com", "super.site",
]);

/** Country endings that take one more label: "foo.co.uk" is the company, "co.uk" is not. */
const TWO_PART_ENDINGS = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "com.au", "net.au", "org.au", "edu.au", "co.nz", "co.jp", "co.in", "co.za", "co.kr",
  "co.il", "co.id", "com.br", "com.mx", "com.sg", "com.hk", "com.cn", "com.tr", "com.ar", "com.co", "com.my", "com.ua",
  "com.ng", "com.eg", "com.pk", "com.np", "com.pl",
]);

function collapse(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

/** The name without a trailing bracket and without a legal form: "Fluency, Inc." is "Fluency". */
export function cleanCompanyName(raw: string): string {
  let name = collapse(raw);
  for (;;) {
    const shorter = collapse(name.replace(TRAILING_BRACKET, "").replace(LEGAL_SUFFIX, "")).replace(/,$/, "");
    if (shorter === name || shorter === "") break;
    name = shorter;
  }
  return name;
}

function plainLetters(text: string): string {
  // NFKD splits "é" into "e" and an accent mark; the mark is then dropped.
  return text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** What two spellings of one name have in common: lower case, letters and digits only. */
export function companyNameKey(raw: string): string {
  const key = plainLetters(cleanCompanyName(raw)).replace(/[^a-z0-9]/g, "");
  return key === "" ? collapse(raw).toLowerCase() : key;
}

/** The key stored in posts.company_key: "Hudson River Trading" is "hudson-river-trading". */
export function companySlug(name: string): string {
  const slug = plainLetters(name).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug === "" ? collapse(name).toLowerCase() : slug;
}

export function isPlaceholderCompany(name: string): boolean {
  return PLACEHOLDER.test(collapse(name));
}

/** "careers.foo.co.uk" is "foo.co.uk". Works without the full list of endings, which is enough for grouping. */
function registrableDomain(host: string): string {
  const labels = host.split(".");
  if (labels.length <= 2) return host;
  const lastTwo = labels.slice(-2).join(".");
  return TWO_PART_ENDINGS.has(lastTwo) ? labels.slice(-3).join(".") : lastTwo;
}

/** The company's own site from a link, or null for no link, a broken one, or a host that many companies share. */
export function companyDomain(url: string | null): string | null {
  if (!url) return null;
  const text = url.trim();
  // An email address is not a site: its host is often a mail service.
  if (text.includes("@") || /^mailto:/i.test(text)) return null;
  let host: string;
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`).hostname.toLowerCase();
  } catch {
    return null;
  }
  host = host.replace(/^www\./, "");
  if (!host.includes(".")) return null;
  const domain = registrableDomain(host);
  return SHARED_HOSTS.has(domain) || SHARED_HOSTS.has(host) ? null : domain;
}

export interface CompanyInput {
  id: number;
  name: string | null;
  url: string | null;
  /** The HN account that posted it. Used only to tell two companies with one name apart. */
  author: string;
  /** The post's month, "2026-03". The newest spelling wins a tie. */
  month: string;
}

export interface CompanyIdentity {
  /** The same for every post of the company. Null with no name or a placeholder name. */
  key: string | null;
  /** The one spelling used for the company. For a placeholder, the cleaned name of the post itself. */
  name: string | null;
  /** The company's own site, taken from any of its posts. */
  domain: string | null;
}

export interface CompanyGrouping {
  byPost: Map<number, CompanyIdentity>;
  /** For review: groups whose posts spell the name in more than one way. */
  merged: { key: string; name: string; spellings: string[]; posts: number }[];
  /** For review: one site used under names that were not put together, because neither starts with the other. */
  sameSiteKeptApart: { domain: string; names: string[] }[];
  /** For review: one name that was split into several companies, with the sites of each. */
  sameNameSplit: { name: string; companies: string[][] }[];
}

/** Sets of items that belong together. `union` joins two sets; `find` names the set an item is in. */
function unionFind() {
  const parent = new Map<string, string>();
  const find = (item: string): string => {
    if (!parent.has(item)) parent.set(item, item);
    let root = item;
    while (parent.get(root) !== root) root = parent.get(root)!;
    parent.set(item, root);
    return root;
  };
  // The root is always the item that sorts first, so the result never depends on the order of the input.
  const union = (a: string, b: string) => {
    const [rootA, rootB] = [find(a), find(b)];
    if (rootA !== rootB) parent.set(rootA < rootB ? rootB : rootA, rootA < rootB ? rootA : rootB);
  };
  return { find, union };
}

function addTo<K, V>(map: Map<K, V[]>, key: K, value: V) {
  map.set(key, [...(map.get(key) ?? []), value]);
}

const byCountThenName = (a: [string, number], b: [string, number]) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1);
/** "RINSE" is all capitals; "Rinse", "V7 Labs" and "telli" are not. */
const isAllCapitals = (text: string) => /[A-Z]/.test(text) && text === text.toUpperCase();

/** Puts the posts of one company together and picks its spelling. */
export function groupCompanies(posts: CompanyInput[]): CompanyGrouping {
  const named = posts.flatMap((post) => {
    if (post.name === null || isPlaceholderCompany(post.name)) return [];
    return [{ ...post, name: post.name, nameKey: companyNameKey(post.name), domain: companyDomain(post.url) }];
  });
  type Named = (typeof named)[number];

  // Step 1 (rules 1 and 3): one node per name, or several when the name is used by different companies.
  const nodeOfPost = new Map<number, string>();
  const splitNames: { nameKey: string; companies: string[][] }[] = [];
  const byNameKey = new Map<string, Named[]>();
  for (const post of named) addTo(byNameKey, post.nameKey, post);
  for (const [nameKey, group] of byNameKey) {
    const domains = [...new Set(group.flatMap((post) => post.domain ?? []))].sort();
    const sites = unionFind();
    for (const a of domains) for (const b of domains) if (a.split(".")[0] === b.split(".")[0]) sites.union(a, b);
    const domainsOfAuthor = new Map<string, string[]>();
    for (const post of group) if (post.domain !== null) addTo(domainsOfAuthor, post.author, post.domain);
    for (const [first, ...rest] of domainsOfAuthor.values()) for (const other of rest) sites.union(first, other);

    const companies = new Map<string, string[]>();
    for (const domain of domains) addTo(companies, sites.find(domain), domain);
    if (companies.size < 2) {
      for (const post of group) nodeOfPost.set(post.id, nameKey);
      continue;
    }
    splitNames.push({ nameKey, companies: [...companies.values()] });
    const postsOfSite = new Map<string, number>();
    const sitesOfAuthor = new Map<string, Map<string, number>>();
    for (const post of group) {
      if (post.domain === null) continue;
      const site = sites.find(post.domain);
      nodeOfPost.set(post.id, `${nameKey}@${site}`);
      postsOfSite.set(site, (postsOfSite.get(site) ?? 0) + 1);
      const own = sitesOfAuthor.get(post.author) ?? new Map<string, number>();
      sitesOfAuthor.set(post.author, own.set(site, (own.get(site) ?? 0) + 1));
    }
    // A post with no link goes with the company its account posted for; an unknown account, with the company that has the most posts.
    const [largest] = [...postsOfSite.entries()].sort(byCountThenName)[0];
    for (const post of group) {
      if (post.domain !== null) continue;
      const own = sitesOfAuthor.get(post.author);
      nodeOfPost.set(post.id, `${nameKey}@${own ? [...own.entries()].sort(byCountThenName)[0][0] : largest}`);
    }
  }

  // Step 2 (rule 2): the same site, and one name starts with the other.
  const nodes = unionFind();
  const nameKeyOfNode = new Map<string, string>();
  const nodesOfDomain = new Map<string, Set<string>>();
  for (const post of named) {
    const node = nodeOfPost.get(post.id)!;
    nodes.find(node);
    nameKeyOfNode.set(node, post.nameKey);
    if (post.domain !== null) nodesOfDomain.set(post.domain, (nodesOfDomain.get(post.domain) ?? new Set()).add(node));
  }
  for (const set of nodesOfDomain.values()) {
    for (const a of set) for (const b of set) {
      const [keyA, keyB] = [nameKeyOfNode.get(a)!, nameKeyOfNode.get(b)!];
      if (keyA !== keyB && keyA.length >= 2 && keyB.startsWith(keyA)) nodes.union(a, b);
    }
  }

  // Step 3: per company, how often each spelling and each site occurs.
  interface Group {
    spellings: Map<string, { count: number; latest: string; nameKey: string }>;
    domains: Map<string, number>;
    posts: number;
  }
  const groups = new Map<string, Group>();
  for (const post of named) {
    const root = nodes.find(nodeOfPost.get(post.id)!);
    const group = groups.get(root) ?? { spellings: new Map(), domains: new Map(), posts: 0 };
    const spelling = cleanCompanyName(post.name);
    const seen = group.spellings.get(spelling) ?? { count: 0, latest: "", nameKey: post.nameKey };
    group.spellings.set(spelling, { ...seen, count: seen.count + 1, latest: post.month > seen.latest ? post.month : seen.latest });
    if (post.domain !== null) group.domains.set(post.domain, (group.domains.get(post.domain) ?? 0) + 1);
    group.posts++;
    groups.set(root, group);
  }

  // Step 4: the spelling. The shortest name is the company ("Microsoft", not "Microsoft Research");
  // among its spellings: not all capitals, then the most common, then the newest.
  const identities = new Map<string, { key: string; name: string; domain: string | null }>();
  const merged: CompanyGrouping["merged"] = [];
  for (const [root, group] of groups) {
    const shortest = Math.min(...[...group.spellings.values()].map((spelling) => spelling.nameKey.length));
    const [name] = [...group.spellings.entries()]
      .filter(([, spelling]) => spelling.nameKey.length === shortest)
      .sort(
        (a, b) =>
          Number(isAllCapitals(a[0])) - Number(isAllCapitals(b[0])) ||
          b[1].count - a[1].count ||
          (a[1].latest < b[1].latest ? 1 : a[1].latest > b[1].latest ? -1 : a[0] < b[0] ? -1 : 1),
      )[0];
    const domain = [...group.domains.entries()].sort(byCountThenName)[0]?.[0] ?? null;
    identities.set(root, { key: companySlug(name), name, domain });
    if (group.spellings.size > 1) merged.push({ key: root, name, spellings: [...group.spellings.keys()].sort(), posts: group.posts });
  }
  // Two companies with one name get the site in their key: "runway-runway-com" and "runway-runwayml-com".
  const rootsOfKey = new Map<string, string[]>();
  for (const [root, identity] of identities) addTo(rootsOfKey, identity.key, root);
  for (const roots of rootsOfKey.values()) {
    if (roots.length < 2) continue;
    roots.sort().forEach((root, index) => {
      const identity = identities.get(root)!;
      identity.key = `${identity.key}-${identity.domain ? companySlug(identity.domain) : index + 1}`;
    });
  }
  for (const entry of merged) entry.key = identities.get(entry.key)!.key;

  const byPost = new Map<number, CompanyIdentity>();
  for (const post of posts) {
    if (post.name === null) byPost.set(post.id, { key: null, name: null, domain: null });
    else if (isPlaceholderCompany(post.name)) byPost.set(post.id, { key: null, name: cleanCompanyName(post.name), domain: companyDomain(post.url) });
  }
  for (const post of named) byPost.set(post.id, identities.get(nodes.find(nodeOfPost.get(post.id)!))!);

  const sameSiteKeptApart = [...nodesOfDomain.entries()]
    .map(([domain, set]) => ({ domain, names: [...new Set([...set].map((node) => identities.get(nodes.find(node))!.name))].sort() }))
    .filter((entry) => entry.names.length > 1)
    .sort((a, b) => b.names.length - a.names.length || (a.domain < b.domain ? -1 : 1));
  const sameNameSplit = splitNames
    .map((entry) => ({ name: cleanCompanyName(byNameKey.get(entry.nameKey)![0].name), companies: entry.companies }))
    .sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));

  return { byPost, merged: merged.sort((a, b) => b.posts - a.posts || (a.name < b.name ? -1 : 1)), sameSiteKeptApart, sameNameSplit };
}
