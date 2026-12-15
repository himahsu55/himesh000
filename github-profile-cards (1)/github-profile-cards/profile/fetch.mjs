import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is not set; skipping GitHub data fetch. No error.');
  process.exit(0);
}

const username = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('./config.json', import.meta.url), 'utf8')).githubUsername;
const query = `query($login:String!){ user(login:$login){ name login followers{totalCount} repositories(ownerAffiliations:OWNER,first:100,orderBy:{field:UPDATED_AT,direction:DESC}){totalCount nodes{name url description stargazerCount primaryLanguage{name} languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}} contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}} totalCommitContributions totalPullRequestContributions totalIssueContributions} pullRequests(first:100){totalCount} issues(first:100){totalCount} starredRepositories{totalCount}}}`;
const response = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables: { login: username } }) });
if (!response.ok) throw new Error(`GitHub API returned ${response.status}`);
const payload = await response.json();
if (payload.errors?.length) throw new Error(payload.errors.map(e => e.message).join('; '));
const u = payload.data.user;
const languageSizes = {};
for (const repo of u.repositories.nodes) for (const edge of repo.languages.edges) languageSizes[edge.node.name] = (languageSizes[edge.node.name] || 0) + edge.size;
const out = {
  fetchedAt: new Date().toISOString(), username: u.login, followers: u.followers.totalCount,
  repos: u.repositories.totalCount, stars: u.repositories.nodes.reduce((sum, repo) => sum + repo.stargazerCount, 0),
  commits: u.contributionsCollection.totalCommitContributions,
  pullRequests: u.pullRequests.totalCount, issues: u.issues.totalCount,
  totalContributions: u.contributionsCollection.contributionCalendar.totalContributions,
  contributionWeeks: u.contributionsCollection.contributionCalendar.weeks,
  languages: Object.entries(languageSizes).map(([name, bytes]) => ({ name, bytes })).sort((a,b)=>b.bytes-a.bytes),
  repositories: u.repositories.nodes.map(r => ({ name:r.name, url:r.url, description:r.description, stars:r.stargazerCount, language:r.primaryLanguage?.name || 'Other' }))
};
const path = new URL('./data/github.json', import.meta.url);
await mkdir(dirname(path.pathname), { recursive: true });
await writeFile(path, JSON.stringify(out, null, 2) + '\n');
console.log(`Saved public GitHub data for @${username}.`);
