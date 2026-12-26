// The user's rules for command tools: what a shell command does, and what each role may do with it.
// It reads the text of the command only. It is a guard against mistakes, not a sandbox.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { addRecord, hashFile, isWhole, readChain } from './chain.mjs';
import { fail, writeJson } from './core.mjs';
import { SECRET_VALUE } from './model.mjs';

const FILE = '.factory/tools.json';
const TOOLS = ['git', 'gh', 'gcloud', 'aws', 'az', 'docker', 'kubectl', 'terraform', 'phones', 'packages', 'other'];
const WHO = ['Claude', 'PM', 'UX', 'TL', 'DEV', 'QA', 'OPS', 'SEC'];
const LEVELS = ['off', 'read', 'ask', 'allow'];
const CLOUD = ['gcloud', 'aws', 'az', 'kubectl', 'terraform'];
const defaults = () => Object.fromEntries(TOOLS.map((t) => [t, Object.fromEntries(WHO.map((w) => [w,
  w === 'PM' || w === 'UX' ? 'off' : ['TL', 'QA', 'SEC'].includes(w) && CLOUD.includes(t) ? 'read' : 'ask']))]));

// ---------- the rules file ----------
// True: the user saved this version in the page. False: somebody changed the file. Null: there is no file.
export function savedInPage(dir, file, action) {
  if (!existsSync(join(dir, file))) return null;
  try {
    const chain = readChain(dir);
    const saved = chain.findLast((r) => r.action === action)?.files[file];
    return isWhole(chain) && Boolean(saved) && saved === hashFile(dir, file);
  } catch { return false; }
}
export function readRules(dir) {
  const plain = { rules: defaults(), blocked: [], mine: false, edited: false };
  const trust = savedInPage(dir, FILE, 'tools');
  if (trust === null) return plain;
  if (!trust) return { ...plain, edited: true };
  try {
    const file = JSON.parse(readFileSync(join(dir, FILE), 'utf8'));
    for (const [tool, row] of Object.entries(file.rules)) Object.assign(plain.rules[tool], row);
    return { ...plain, blocked: file.blocked, mine: true };
  } catch { return { ...plain, edited: true }; }
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
export function saveRules(dir, body) {
  if (!isObject(body) || Object.keys(body).some((k) => !['do', 'rules', 'blocked'].includes(k))) fail('Send only rules and blocked.');
  const { rules, blocked } = readRules(dir);
  if (body.rules !== undefined) {
    if (!isObject(body.rules)) fail('rules must be a table of tools.');
    for (const [tool, row] of Object.entries(body.rules)) {
      if (!TOOLS.includes(tool) || !isObject(row)) fail(`"${tool}" is not a tool. Tools: ${TOOLS.join(', ')}.`);
      for (const [who, level] of Object.entries(row)) {
        if (!WHO.includes(who) || !LEVELS.includes(level)) fail(`Rule for ${tool}: use a role (${WHO.join(', ')}) and a level (${LEVELS.join(', ')}).`);
        rules[tool][who] = level;
      }
    }
  }
  const texts = body.blocked ?? blocked;
  if (!Array.isArray(texts) || texts.length > 50 || !texts.every((t) => typeof t === 'string' && t.trim().length >= 2 && t.length <= 200)) fail('Blocked texts: at most 50, each 2 to 200 characters.');
  writeJson(join(dir, FILE), { rules, blocked: [...new Set(texts.map((t) => t.trim()))] });
  addRecord(dir, { action: 'tools', summary: 'Rules for tools' }, [FILE]);
}

// ---------- the log ----------
const cache = new Map(); // the page asks every second
export function readLog(dir, name) {
  const file = join(dir, '.factory', name);
  if (!existsSync(file)) return [];
  const { mtimeMs, size, ino } = statSync(file);
  const stamp = `${mtimeMs}:${size}:${ino}`;
  if (cache.get(file)?.stamp !== stamp) cache.set(file, { stamp, rows: readFileSync(file, 'utf8').split('\n').flatMap((line) => { try { return [JSON.parse(line) ?? {}]; } catch { return []; } }) });
  return cache.get(file).rows;
}
export function readCommands(dir) {
  const rows = new Map();
  for (const { k, ...rest } of readLog(dir, 'commands.jsonl')) {
    if (k === 'start') rows.set(rest.id, { ...rest });
    else if (k === 'end' && rows.has(rest.id)) { const { at, id, ...result } = rest; Object.assign(rows.get(id), result); }
  }
  return [...rows.values()];
}

// ---------- hide keys ----------
const HIDE = [
  [/-----BEGIN[\s\S]*?(-----END[^\n-]*-----|$)/g, '[hidden]'],
  [/(sk_(live|test)_|AKIA|gh[pousr]_|github_pat_|xox[abp]-)[\w-]{8,}/g, '[hidden]'],
  [/(:\/\/)[^\s:/"'@]{1,200}:[^\s"']{1,500}@/g, '$1[hidden]@'],
  [/(authorization["']?\s*[:=]\s*)[^"'\n]+/gi, '$1[hidden]'],
  [/(--[\w-]{0,40}(password|token|secret|api-?key)(=|\s+))("[^"]*"|'[^']*'|[^\s"']+)/gi, '$1[hidden]'],
  [/((key|token|secret|password|passwd)\w{0,40}["']?\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s"'&;|]+)/gi, '$1[hidden]'],
  [/\b((mysql\w*|mariadb|sshpass|docker login)\b[^|;&\n]*?\s-p\s*)("[^"]*"|'[^']*'|[^\s"']+)/g, '$1[hidden]'],
];
export function hide(text) {
  const out = HIDE.reduce((t, [find, put]) => t.replace(find, put), String(text));
  return SECRET_VALUE.test(out.replaceAll('://[hidden]@', '')) ? 'Hidden: it looked like it holds a key.' : out;
}

// ---------- the shell splitter ----------
// Gives every simple command, also those inside $( ), backticks, ( ) and here-documents.
function split(src) {
  const cmds = [];
  let bad = false, tricky = false;

  function backtick(i) {
    let j = i + 1;
    while (j < src.length && src[j] !== '`') j += src[j] === '\\' ? 2 : 1;
    if (j >= src.length) bad = true;
    const inner = split(src.slice(i + 1, j).replace(/\\([`\\$])/g, '$1'));
    cmds.push(...inner.cmds);
    bad ||= inner.bad;
    tricky = true;
    return j + 1;
  }

  function scan(i, close, depth) {
    if (depth > 30) { bad = true; return src.length; }
    const fresh = (piped) => ({ words: [], dyn: new Set(), redirects: [], stdin: '', piped });
    let cmd = fresh(false), word = null, quoted = false, dyn = false, redirect = null;
    const docs = [];
    const add = (s) => { word = (word ?? '') + s; };
    const endWord = () => {
      if (word === null) return;
      if (redirect === '<<') docs.push({ cmd, end: word, quoted });
      else if (redirect === '<<<') cmd.stdin += word;
      else if (redirect) cmd.redirects.push({ op: redirect, target: word });
      else { if (dyn) cmd.dyn.add(cmd.words.length); cmd.words.push(word); }
      word = redirect = null;
      quoted = dyn = false;
    };
    const endCmd = (piped = false) => {
      endWord();
      redirect = null;
      if (cmd.words.length || cmd.redirects.length) cmds.push(cmd);
      cmd = fresh(piped);
    };
    const sub = (from) => { tricky = dyn = true; add('$()'); return scan(from, ')', depth + 1); };
    const variable = (at) => /[\w{@*#?!$-]/.test(src[at + 1] ?? '');

    while (i < src.length) {
      const c = src[i], next = src[i + 1];
      if (c === ' ' || c === '\t' || c === '\r') { endWord(); i++; } else if (c === '\n') {
        endCmd();
        i++;
        for (const doc of docs.splice(0)) {
          let body = '';
          while (i < src.length) {
            const nl = src.indexOf('\n', i), end = nl < 0 ? src.length : nl;
            const line = src.slice(i, end);
            i = end + 1;
            if (line.replace(/^\t+/, '') === doc.end) break;
            body += `${line}\n`;
          }
          doc.cmd.stdin += body;
          if (!doc.quoted) for (const m of body.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)) { const inner = split(m[1] ?? m[2]); cmds.push(...inner.cmds); tricky = true; }
        }
      } else if (c === '#' && word === null) {
        while (i < src.length && src[i] !== '\n') i++;
      } else if (c === '\\') {
        if (next !== '\n') { add(next ?? ''); quoted = true; }
        i += 2;
      } else if (c === "'") {
        const end = src.indexOf("'", i + 1);
        if (end < 0) bad = true;
        add(src.slice(i + 1, end < 0 ? src.length : end));
        quoted = true;
        i = end < 0 ? src.length : end + 1;
      } else if (c === '"') {
        add('');
        quoted = true;
        for (i++; i < src.length && src[i] !== '"';) {
          if (src[i] === '\\' && '$`"\\\n'.includes(src[i + 1])) { if (src[i + 1] !== '\n') add(src[i + 1]); i += 2; } else if (src[i] === '$' && src[i + 1] === '(') i = sub(i + 2);
          else if (src[i] === '`') { dyn = true; add('$()'); i = backtick(i); } else { if (src[i] === '$' && variable(i)) tricky = dyn = true; add(src[i++]); }
        }
        if (i >= src.length) bad = true;
        i++;
      } else if (c === '$' && next === '(') i = sub(i + 2);
      else if (c === '$') {
        if (next === "'" || variable(i)) tricky = dyn = true;
        add(c);
        i++;
      } else if (c === '`') { dyn = true; add('$()'); i = backtick(i); } else if (c === ';') { endCmd(); i++; } else if (c === '|') {
        endCmd(next !== '|');
        i += next === '|' || next === '&' ? 2 : 1;
      } else if (c === '&' && next !== '>') { endCmd(); i += next === '&' ? 2 : 1; } else if (c === '(') { endCmd(); i = scan(i + 1, ')', depth + 1); } else if (c === ')') {
        if (close) { endCmd(); return i + 1; }
        endCmd(); // a "case" pattern
        i++;
      } else if (c === '<' || c === '>' || c === '&') {
        if ((c === '<' || c === '>') && next === '(') { i = sub(i + 2); continue; }
        if (word !== null && /^\d+$/.test(word) && !quoted) word = null;
        endWord();
        const op = /^(<<<|<<-|<<|<>|<&|<|&>>|&>|>>|>\||>&|>)/.exec(src.slice(i, i + 3))[0];
        i += op.length;
        const copy = /&$/.test(op) && /^(\d+|-)/.exec(src.slice(i));
        if (copy) i += copy[0].length;
        else redirect = op === '<<-' ? '<<' : op;
      } else {
        if (c === '{' && /^\{[^\s{}]*(,|\.\.)[^\s{}]*\}/.test(src.slice(i))) tricky = dyn = true;
        add(c);
        i++;
      }
    }
    if (close) bad = true;
    endCmd();
    return i;
  }

  scan(0, null, 0);
  return { cmds, bad, tricky };
}

// ---------- what a command does ----------
const ALIAS = { gsutil: 'gcloud', bq: 'gcloud', 'docker-compose': 'docker', podman: 'docker', oc: 'kubectl', helm: 'kubectl', tofu: 'terraform', terragrunt: 'terraform', simctl: 'phones', adb: 'phones', emulator: 'phones' };
for (const t of ['npm', 'pnpm', 'yarn', 'bun', 'pip', 'pip3', 'pipx', 'uv', 'poetry', 'cargo', 'go', 'gem', 'bundle', 'composer', 'brew', 'twine']) ALIAS[t] = 'packages';
const toolOf = (name) => (TOOLS.includes(name) && !['phones', 'packages', 'other'].includes(name) ? name : Object.hasOwn(ALIAS, name) ? ALIAS[name] : undefined);
const MENTION = /(?<![\w.-])(git|gh|gcloud|gsutil|aws|az|docker|docker-compose|podman|kubectl|helm|terraform|tofu|npm|pnpm|yarn|bun|pip|cargo|gem|composer|brew|twine|adb|simctl|emulator)(?![\w-])/gi;
const mentioned = (text) => [...new Set([...text.matchAll(MENTION)].map((m) => m[1].toLowerCase()))];
const nameOf = (word) => word.split('/').at(-1).toLowerCase().replace(/\.exe$/, '');

const WRAPPERS = new Set(['sudo', 'doas', 'env', 'time', 'nice', 'ionice', 'nohup', 'setsid', 'stdbuf', 'timeout', 'gtimeout', 'xargs', 'command', 'exec', 'builtin', 'npx', 'bunx', 'watch', 'parallel', 'unbuffer', 'caffeinate', 'chronic', 'flock', 'su', 'script', 'arch', 'xcrun']);
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish']);
const CODE = /^(python[\d.]*|node|deno|ruby|perl|php|awk|gawk|osascript|alias|trap|pwsh|powershell)$/;
const KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'fi', 'do', 'done', 'while', 'until', '!', '{', '}', 'coproc']);
const READERS = new Set(['cat', 'head', 'tail', 'less', 'more', 'bat', 'grep', 'egrep', 'rg', 'awk', 'sed', 'strings', 'xxd', 'od', 'base64', 'sort', 'cut', 'nl', 'tac']);
const SECRET_FILE = /(^|\/)\.env(\.(?!example$|sample$|template$)[\w.-]+)?$/i;

const words = (args, valueFlags = []) => {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('-')) out.push(args[i]);
    else if (valueFlags.includes(args[i])) i++;
  }
  return out;
};
const has = (args, ...flags) => args.some((a) => flags.some((f) => a === f || a.startsWith(`${f}=`)));
const oneOf = (list) => new RegExp(`^(${list})$`);

const GIT_READ = oneOf('status|log|diff|show|blame|rev-parse|rev-list|ls-files|ls-tree|ls-remote|cat-file|describe|shortlog|fetch|grep|merge-base|for-each-ref|show-ref|name-rev|version|help');
const GIT_LOCAL = oneOf('add|commit|switch|checkout|merge|rebase|reset|restore|cherry-pick|revert|init|clone|pull|mv|rm|clean|apply|am|bisect|notes|gc|submodule|format-patch|sparse-checkout|update-index');

function git(args) {
  let i = 0, odd = false;
  for (; i < args.length && args[i].startsWith('-'); i++) {
    if (['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env'].includes(args[i])) {
      if (args[i] !== '-C') odd = true; // a setting can change what a read does
      if (args[i] === '-c' && /^(alias|core\.(sshcommand|pager|fsmonitor|hookspath)|diff\.external)/i.test(args[i + 1] ?? '')) return { cls: 'unknown', odd };
      i++;
    } else if (/^--(git-dir|work-tree|config-env|exec-path)=/.test(args[i])) odd = true;
  }
  const [sub, ...rest] = args.slice(i);
  if (!sub) return { cls: 'read', odd };
  const found = (cls) => ({ cls, odd: odd || rest.some((a) => a.includes('::') || /^--(no-index|ext-diff|upload-pack|receive-pack|exec)/.test(a)) });
  const plain = words(rest);
  if (sub === 'push' || sub === 'send-pack') {
    const danger = rest.some((a) => /^--(force|force-with-lease|force-if-includes|mirror|delete|prune)(=|$)/.test(a) || /^-[a-z0-9]*[fd]/i.test(a) || /^[+:]./.test(a));
    return found(danger ? 'danger' : 'change');
  }
  if (rest.some((a) => /^--(upload-pack|receive-pack)/.test(a)) || (sub === 'grep' && rest.some((a) => /^(-O|--open-files-in-pager)/.test(a)))) return found('unknown');
  if (GIT_READ.test(sub)) return found(has(rest, '--output') ? 'local' : 'read');
  if (sub === 'remote') return found(!plain.length || ['show', 'get-url'].includes(plain[0]) ? 'read' : 'change');
  if (sub === 'branch') return found(rest.every((a) => /^(-a|-r|-v|-vv|--all|--remotes|--verbose|--list|--show-current|--merged|--no-merged|--contains)$/.test(a)) ? 'read' : 'local');
  if (sub === 'tag') return found(!rest.length || has(rest, '-l', '--list') ? 'read' : 'local');
  if (sub === 'stash' || sub === 'worktree') return found(['list', 'show'].includes(plain[0]) ? 'read' : 'local');
  if (sub === 'reflog') return found(['expire', 'delete'].includes(plain[0]) ? 'local' : 'read');
  if (sub === 'config') {
    if (has(rest, '--get', '--get-all', '--list', '-l', '--get-regexp') || ['get', 'list'].includes(plain[0])) return found('read');
    return found(rest.some((a) => /^(remote\.|url\.|alias\.|core\.(sshcommand|pager|hookspath|fsmonitor)|push\.)/i.test(a)) ? 'change' : 'local');
  }
  // Any other word can be an alias for anything.
  return found(GIT_LOCAL.test(sub) ? 'local' : 'unknown');
}

function gh(args) {
  const [noun, verb] = words(args, ['-R', '--repo', '--hostname', '-X', '--method', '-H', '--header', '-f', '--raw-field', '-F', '--field', '--input', '-q', '--jq', '-t', '--template']);
  const odd = has(args, '--hostname') || args.some((a) => /^https?:/.test(a));
  const found = (cls) => ({ cls, odd });
  if (!noun) return found('read');
  const method = args.map((a, i) => /^(-X|--method)$/.test(a) ? args[i + 1] : /^(-X|--method=)(.+)$/.exec(a)?.[2]).find(Boolean)?.toUpperCase();
  if ((noun === 'repo' && verb === 'delete') || (noun === 'pr' && verb === 'merge') || (noun === 'auth' && (verb === 'token' || has(args, '--show-token') || (verb === 'status' && has(args, '-t'))))
    || (['secret', 'release'].includes(noun) && ['delete', 'remove'].includes(verb)) || (noun === 'api' && method === 'DELETE')) return found('danger');
  if (noun === 'api') return found((method ?? 'GET') === 'GET' && !args.some((a) => /^(-f|-F|--field|--raw-field|--input)/.test(a)) && verb !== 'graphql' ? 'read' : 'change');
  if (noun === 'search' || noun === 'version' || noun === 'help') return found('read');
  if (!/^(pr|issue|repo|run|workflow|release|secret|variable|label|gist|cache|ruleset|project|auth|org|ssh-key|gpg-key|codespace|config)$/.test(noun)) return found('unknown');
  return found(/^(list|view|status|diff|checks|watch|get)$/.test(verb ?? '') ? 'read' : 'change');
}

const CHANGE_VERB = /^(create|update|delete|deploy|set|add|remove|start|stop|restart|reset|apply|patch|import|export|enable|disable|run|submit|ssh|scp|cp|mv|rm|sync|rsync|login|logout|init|activate|revoke|attach|detach|resize|rollback|promote|execute|invoke|send|publish|put|upload|download|mb|rb|purge|terminate|restore|scale|write|call|access|sign)([-_].*)?$/;
const READ_VERB = /^(list|describe|get|show|read|ls|search|version|info|help|tail|exists|stat|du|head|filter|scan|query|lookup|batch-get|wait)([-_].*)?$/;
const verbClass = (list) => {
  const verb = list.find((w) => CHANGE_VERB.test(w) || READ_VERB.test(w));
  return !verb ? 'unknown' : CHANGE_VERB.test(verb) ? 'change' : 'read';
};

function gcloud(args, name) {
  const list = words(args, ['--project', '--account', '--configuration', '--format', '--region', '--zone', '--filter', '--limit']);
  const odd = has(args, '--flags-file', '--log-http', '--access-token-file', '--impersonate-service-account');
  const recursive = args.some((a) => a === '--recursive' || /^-[a-z]*r/i.test(a));
  const danger = list.includes('delete') || list.includes('rb') || (list.includes('rm') && recursive) || /(^| )secrets versions access( |$)/.test(list.join(' ')) || list.some((w) => /^(print-access-token|print-identity-token|config-helper|print-refresh-token)$/.test(w))
    || (name === 'gsutil' && list[0] === 'rsync' && args.includes('-d')) || (name === 'bq' && list[0] === 'rm');
  if (!list.length) return { cls: 'read', odd };
  // "run" and "deploy" are also names of command groups.
  const group = list.findIndex((w) => !/^(alpha|beta)$/.test(w));
  return { cls: danger ? 'danger' : verbClass(/^(run|deploy)$/.test(list[group]) && list.length > group + 2 ? list.toSpliced(group, 1) : list), odd };
}

function aws(args) {
  const [service, op = ''] = words(args, ['--profile', '--region', '--output', '--endpoint-url', '--query', '--color', '--ca-bundle', '--cli-read-timeout', '--cli-connect-timeout']);
  const odd = has(args, '--endpoint-url', '--ca-bundle', '--no-verify-ssl');
  const found = (cls) => ({ cls, odd });
  if (!service || service === 'help') return found('read');
  if (/^(delete|terminate|batch-delete)/.test(op) || (service === 's3' && (op === 'rb' || (op === 'rm' && has(args, '--recursive')) || (op === 'sync' && has(args, '--delete'))))
    || /get-secret-value|get-login-password|get-session-token|get-federation-token|^assume-role|export-credentials/.test(op) || (service === 'ssm' && /^get-parameter/.test(op) && has(args, '--with-decryption'))
    || (service === 'configure' && op === 'get' && args.some((a) => /secret|token/i.test(a)))) return found('danger');
  if (op === 'get-object') return found('change'); // it writes a file
  return found(op === 'help' || (service === 's3' && op === 'ls') || (service === 'logs' && op === 'tail') || /^(describe|list|get|head|filter|scan|query|lookup|search|batch-get)(-|$)/.test(op) ? 'read' : verbClass([op]) === 'unknown' ? 'unknown' : 'change');
}

function az(args) {
  const list = words(args, ['--subscription', '-o', '--output', '--query', '-g', '--resource-group', '-n', '--name', '--vault-name']);
  const line = list.join(' ');
  if (!list.length) return { cls: 'read' };
  if (list.some((w) => w === 'delete' || w === 'purge') || /keyvault secret (show|download)|get-access-token|keys list|list-keys|list-connection-strings|show-connection-string|list-credentials|credential show/.test(line)) return { cls: 'danger' };
  return { cls: verbClass(list) };
}

function docker(args, name) {
  const list = words(args, ['-H', '--host', '--context', '-c', '--config', '-l', '--log-level', '-f', '--file', '-p', '--project-name']);
  const odd = has(args, '-H', '--host', '--config', '--context');
  const [a, b] = name === 'docker-compose' ? ['compose', list[0]] : list;
  const found = (cls) => ({ cls, odd });
  if (!a) return found('read');
  if ((a === 'system' && b === 'prune') || (a === 'volume' && ['rm', 'remove', 'prune'].includes(b)) || (a === 'compose' && b === 'down' && has(args, '-v', '--volumes'))) return found('danger');
  if (a === 'compose') return found(/^(ps|logs|config|ls|images|top|version)$/.test(b) ? 'read' : 'change');
  if (/^(ps|images|inspect|logs|version|info|stats|top|port|diff|history|search)$/.test(a) || /^(ls|list|inspect)$/.test(b)) return found('read');
  return found('change');
}

function kubectl(args, name) {
  const list = words(args, ['-n', '--namespace', '--context', '--kubeconfig', '--cluster', '--user', '-s', '--server', '--as', '--token', '-o', '--output', '-l', '--selector', '-f', '--filename', '-c', '--container']);
  const odd = has(args, '--kubeconfig', '-s', '--server', '--token');
  const [verb, b = ''] = list;
  const found = (cls) => ({ cls, odd });
  if (!verb) return found('read');
  if (verb === 'delete' || (name === 'helm' && verb === 'uninstall')) return found('danger');
  if (verb === 'get' && list.slice(1).some((w) => /(^|,)secrets?($|[,./])/.test(w)) && args.some((a) => /^(-o|--output|--template)/.test(a))) return found('danger');
  if ((verb === 'create' && b === 'token') || (verb === 'config' && b === 'view' && has(args, '--raw'))) return found('danger');
  if (name === 'helm') return found(/^(list|ls|status|history|search|show|version|get|lint|template|env)$/.test(verb) ? 'read' : 'change');
  if (/^(get|describe|logs|top|explain|api-resources|api-versions|version|cluster-info|events|diff)$/.test(verb)) return found(b === 'dump' ? 'change' : 'read');
  if ((verb === 'config' && /^(view|get-|current-context)/.test(b)) || (verb === 'rollout' && /^(status|history)$/.test(b)) || (verb === 'auth' && b === 'can-i')) return found('read');
  return found(/^(apply|create|edit|patch|replace|scale|autoscale|rollout|set|label|annotate|expose|run|exec|cp|port-forward|proxy|attach|drain|cordon|uncordon|taint|debug|config|auth|certificate|kustomize)$/.test(verb) ? 'change' : 'unknown');
}

function terraform(args) {
  const [verb, b] = words(args);
  if (!verb) return { cls: 'read' };
  if (verb === 'destroy' || args.some((a) => /^--?destroy$/.test(a)) || (verb === 'apply' && args.some((a) => /^--?auto-approve(=true)?$/.test(a)))) return { cls: 'danger' };
  if (/^(show|output)$/.test(verb) && args.some((a) => /^--?(json|raw)$/.test(a))) return { cls: 'change' }; // these print secret values in clear text
  if (/^(validate|show|output|providers|version|graph|plan)$/.test(verb)) return { cls: args.some((a) => /^--?(out|generate-config-out)(=|$)/.test(a)) ? 'change' : 'read' };
  if (verb === 'state') return { cls: b === 'list' || b === 'show' ? 'read' : b === 'pull' ? 'unknown' : 'change' };
  if (verb === 'fmt') return { cls: args.some((a) => /^--?check$/.test(a)) ? 'read' : 'local' };
  return { cls: /^(init|get)$/.test(verb) ? 'local' : 'change' };
}

const RISKY_SCRIPT = /deploy|publish|release|migrate|production|(^|[^a-z])prod($|[^a-z])/i;
function packages(args, name) {
  const [sub = '', script = ''] = words(args, ['--prefix', '-w', '--workspace', '-C', '--dir', '--filter', '-F', '--cwd', '--manifest-path']);
  if (/^(publish|unpublish|deploy|release|deprecate|dist-tag|owner|access|login|adduser|token|yank)$/.test(sub) || (name === 'gem' && sub === 'push') || (name === 'twine' && sub === 'upload')) return { cls: 'change' };
  const run = /^(run|run-script)$/.test(sub) ? script : ['yarn', 'pnpm', 'bun', 'npm'].includes(name) ? sub : '';
  return { cls: RISKY_SCRIPT.test(run) && !/^(add|install|i|remove|uninstall|why|info|view|ls|list|test)$/.test(sub) ? 'change' : 'local' };
}

// iOS simulators and Android devices. Looking is a read. Wiping, removing and a shell on the device are never allowed.
// The options before the word of simctl take a value, so they are skipped first.
function simctlWords(args) {
  let i = 0;
  while (/^--(set|profiles)(=|$)/.test(args[i] ?? '')) i += args[i].includes('=') ? 1 : 2;
  return args.slice(i);
}
// What "simctl spawn" starts. null: an option that we do not know, so the program cannot be found for certain.
function spawned(args) {
  let i = 1;
  for (; args[i]?.startsWith('-'); i++) {
    if (/^(-a|--arch)$/.test(args[i])) i++;
    else if (!/^(-w|--wait-for-debugger|-s|--standalone|--arch=.*|--checked-allocations)$/.test(args[i])) return null;
  }
  return args.slice(i + 1);
}
function phones(args, name) {
  if (name === 'simctl') {
    const own = simctlWords(args);
    const odd = { cls: 'unknown', ask: true, reason: 'This simctl command has an option that Role Book does not know, so it cannot be checked.' };
    if (own[0]?.startsWith('-')) return odd;
    const [verb, a, b] = words(own);
    // A picture is a read only when it goes to the output: with a path it can write over a file.
    if (!verb || /^(list|listapps|appinfo|get_app_container|getenv|help)$/.test(verb) || (verb === 'io' && b === 'screenshot' && own.slice(own.indexOf('screenshot') + 1).every((x, i, all) => (i === all.length - 1 ? x === '-' : /^--(type|display|mask)=[\w-]+$/.test(x))) && own.at(-1) === '-')) return { cls: 'read' };
    if (verb === 'spawn' && !spawned(own)) return odd;
    if (/^(erase|delete|uninstall)$/.test(verb) || (verb === 'shutdown' && a === 'all')) return { cls: 'danger' };
    return { cls: /^(boot|bootstatus|install|launch|terminate|shutdown|create|clone|spawn|openurl|push|privacy|io|addmedia|location|ui|status_bar)$/.test(verb) ? 'change' : 'unknown' };
  }
  if (name === 'emulator') {
    if (args.includes('-wipe-data')) return { cls: 'danger' };
    return { cls: args.every((a) => /^-(list-avds|help|version)$/.test(a)) && args.length ? 'read' : 'change' };
  }
  let i = 0;
  for (; args[i]?.startsWith('-'); i++) if (/^(-[stHPL]|--one-device)$/.test(args[i])) i++;
  const [verb, ...rest] = args.slice(i);
  const odd = args.slice(0, i).some((a) => /^-[HL]$/.test(a)); // another machine
  const found = (cls) => ({ cls, odd });
  // "wait-for-device shell ..." is two commands in one.
  if (/^wait-for-/.test(verb ?? '')) return { ...phones(rest, name), odd };
  if (!verb || /^(devices|version|help|get-state|get-serialno)$/.test(verb)) return found('read');
  // The words after exec-out go to the shell of the device: only the plain picture is a read.
  if (verb === 'exec-out' && rest[0] === 'screencap' && rest.slice(1).every((a) => a === '-p')) return found('read');
  if (/^(shell|exec-out|exec-in|uninstall)$/.test(verb)) return found('danger');
  if (verb === 'logcat') return found(rest.some((a) => /^(-c|--clear|-f|--file)/.test(a)) ? 'change' : 'read');
  return found(/^(install|install-multiple|start-server|kill-server|push|pull|reboot|root|unroot|connect|disconnect|forward|reverse|emu|sideload|bugreport|tcpip)$/.test(verb) ? 'change' : 'unknown');
}

const CLASSIFY = { git, gh, gcloud, aws, az, docker, kubectl, terraform, phones, packages };
const look = (name, args) => { const tool = toolOf(name); return { tool, ...CLASSIFY[tool](args, name) }; };

// Writes to the files that hold the rules, the history, the log and the checks.
function factoryWrites(cmd, name, args, inFactory) {
  const out = cmd.redirects.filter((r) => r.op.includes('>')).map((r) => r.target);
  if (['tee', 'rm', 'mv', 'truncate', 'shred', 'ln', 'unlink'].includes(name) || (['sed', 'perl'].includes(name) && args.some((a) => /^(-[a-z]*i|--in-place)/.test(a)))) out.push(...words(args));
  if (['cp', 'install', 'rsync'].includes(name)) out.push(words(args).at(-1) ?? '');
  if (['cp', 'install', 'mv', 'ln'].includes(name)) args.forEach((a, i) => { const m = /^(?:-[a-zA-Z]*t|--t[a-z-]*(?:=|$))(.*)$/.exec(a); if (m) out.push(m[1] || args[i + 1] || ''); });
  if (inFactory && name === 'ln') out.push(...words(args).map((a) => a.split('/').at(-1))); // with one path, the link gets its name and lands here
  if (toolOf(name) === 'phones') out.push(...args.map((a) => a.replace(/^--[\w-]+=/, ''))); // pictures, videos, logs and pulled files
  if (name === 'dd') out.push(...args.filter((a) => a.startsWith('of=')).map((a) => a.slice(3)));
  // Without a good look at the target, a pulled file could land here under any name.
  if (inFactory && name === 'adb' && args.includes('pull')) out.push('.factory');
  return out.flatMap((path) => {
    const p = posix.normalize(path).replace(/(?<=.)\/$/, '').toLowerCase();
    const file = /(^|\/)\.factory\/(tools\.json|team\.json|chain\.jsonl|commands\.jsonl|agents\.jsonl|checks\.json)$/.exec(p)?.[2]
      ?? (inFactory ? /^(?:\.\.\/)*(tools\.json|team\.json|chain\.jsonl|commands\.jsonl|agents\.jsonl|checks\.json)$/.exec(p)?.[1] : undefined);
    if (file === 'checks.json') return [{ tool: 'other', cls: 'change', ask: true, reason: 'This writes .factory/checks.json. The user must see the change.' }];
    // Inside the folder, only a plain name or a full path is clear: ".", a variable, "~+" or "*" can be the folder itself.
    if (file || /(^|\/)\.factory(\/\*)?$/.test(p) || (inFactory && (/^[./]*$|^\/proc\//.test(p) || !/^(\/[^$`*?[\]{}]*|[\w./-]+)$/.test(p)))) return [{ tool: 'other', cls: 'danger', reason: `This writes to .factory/${file ?? ''}. Only the workspace page and the hooks write there.` }];
    return [];
  });
}

const FILTERS = { head: 0, tail: 0, wc: 0, cut: 0, sort: 0, uniq: 0, cat: 0, tr: 2, column: 0, nl: 0, grep: 1, jq: 1 };
const isFilter = (cmd, name, args) => cmd.piped && Object.hasOwn(FILTERS, name) && cmd.words[0] === name
  && words(args, ['-n', '-c', '-d', '-f', '-k', '-t', '-m', '-A', '-B', '-C', '-s']).filter((a) => !/^\d+$/.test(a)).length <= FILTERS[name]
  && !args.some((a) => /^(-[a-zA-Z]*[oT]|--output|--compress|--files0|--rawfile|--slurpfile|--from-file|--args|--jsonargs|-L)/.test(a))
  && !(name === 'grep' && args.some((a) => /^(-[a-zA-Z]*[rRf]|--recursive|--file)/.test(a)))
  && !(name === 'jq' && args.some((a) => /env|^-[a-zA-Z]*f|input_filename|import|include/i.test(a)));

// One simple command as findings: {tool, cls: read|local|change|unknown|danger, clean: may be allowed}.
function analyze(cmd, ctx, depth = 0) {
  if (depth > 8) return [{ tool: 'other', cls: 'unknown', ask: true, reason: 'The command is too deeply nested to check.' }];
  const inner = (text) => { const s = split(text); ctx.bad ||= s.bad; return s.cmds.flatMap((c) => analyze(c, ctx, depth + 1)); };
  const unknown = (text) => mentioned(text).map((n) => ({ tool: toolOf(n), cls: 'unknown' }));
  let at = 0;
  const found = [];
  let clean = true;
  for (; at < cmd.words.length; at++) {
    const w = cmd.words[at];
    const assign = /^([A-Za-z_]\w*)\+?=([\s\S]*)$/.exec(w);
    if (assign) {
      clean = false;
      if (/^(GIT_|PAGER$|EDITOR$|VISUAL$|BASH_ENV$)/.test(assign[1]) && /\s/.test(assign[2])) found.push(...inner(assign[2]));
    } else if (!KEYWORDS.has(w)) break;
  }
  let dyn = cmd.dyn.has(at);
  let name = nameOf(cmd.words[at] ?? '');
  let args = cmd.words.slice(at + 1);
  let wrapped = false;
  while (WRAPPERS.has(name)) {
    wrapped = true;
    clean = false;
    if (name === 'command' && has(args, '-v', '-V')) return found;
    const known = args.findIndex((a) => { const n = nameOf(a); return toolOf(n) || SHELLS.has(n) || WRAPPERS.has(n) || n === 'eval'; });
    const text = args.find((a) => /\s/.test(a) && mentioned(a).length);
    const first = known >= 0 ? known : args.findIndex((a) => !a.startsWith('-') && !a.includes('=') && !/^\d+[smhd]?$/.test(a));
    if (known < 0 && text) return [...found, ...inner(text)];
    if (first < 0) {
      if (name === 'env') found.push({ tool: 'other', cls: 'danger', reason: 'This prints all environment values, and they can hold keys.' });
      return found;
    }
    const via = name;
    name = nameOf(args[first]);
    args = args.slice(first + 1);
    // xargs adds words that we cannot see.
    if (via === 'xargs' && toolOf(name)) found.push({ tool: toolOf(name), cls: 'unknown' });
  }

  found.push(...factoryWrites(cmd, name, args, ctx.inFactory));
  const inputs = cmd.redirects.filter((r) => r.op === '<').map((r) => r.target);
  if (READERS.has(name) && [...args, ...inputs].some((a) => SECRET_FILE.test(a))) found.push({ tool: 'other', cls: 'danger', reason: 'This prints a .env file, and it holds keys.' });
  if (name === 'printenv' && (!words(args).length || words(args).some((a) => /key|token|secret|pass/i.test(a)))) found.push({ tool: 'other', cls: 'danger', reason: 'This prints environment values that can hold keys.' });
  const writes = cmd.redirects.some((r) => r.op.includes('>') && !/^\/dev\/(null|stderr|stdout)$/.test(r.target));

  if (dyn) {
    // The name of the program is not in the text: check the words as every tool that the text names.
    for (const n of mentioned(ctx.text)) found.push({ ...look(n, args), tool: toolOf(n) }, { tool: toolOf(n), cls: 'unknown' });
  } else if (toolOf(name)) {
    const one = look(name, args);
    if (one.cls === 'read' && cmd.dyn.has(at + 1)) one.cls = 'unknown';
    found.push({ ...one, clean: clean && !wrapped && !writes && !one.odd && !cmd.words[at].includes('/') });
    if (name === 'git' && args.includes('foreach')) found.push(...inner(args.at(-1)));
    if (name === 'git') args.forEach((a, i) => { if (a === '-x' || a === '--exec') found.push(...inner(args[i + 1] ?? '')); else if (a.startsWith('--exec=')) found.push(...inner(a.slice(7))); });
    if (name === 'git' && args[0] === 'bisect' && args[1] === 'run') found.push(...inner(args.slice(2).join(' ')));
    const dash = args.indexOf('--');
    if (dash >= 0 && ['docker', 'kubectl'].includes(toolOf(name))) found.push(...inner(args.slice(dash + 1).join(' ')));
    // A program started in a simulator runs on this computer.
    if (name === 'simctl' && simctlWords(args)[0] === 'spawn') found.push(...inner((spawned(simctlWords(args)) ?? []).map((a) => `'${a.replaceAll("'", "'\\''")}'`).join(' ')));
    if (toolOf(name) === 'packages' && ['exec', 'dlx', 'x'].includes(words(args)[0])) found.push(...inner(args.slice(args.indexOf(words(args)[0]) + 1).filter((a) => a !== '--').join(' ')));
  } else if (SHELLS.has(name)) {
    const c = args.findIndex((a) => /^-[a-z]*c$/.test(a));
    if (c >= 0) found.push(...inner(args[c + 1] ?? ''));
    else if (cmd.stdin) found.push(...inner(cmd.stdin));
    else if (cmd.piped || !words(args).length) found.push(...unknown(ctx.text));
  } else if (name === 'eval') {
    found.push(...inner(args.join(' ')), ...(cmd.words.some((_, i) => cmd.dyn.has(i)) ? unknown(ctx.text) : []));
  } else if (name === 'ssh') {
    let host = 0;
    while (args[host]?.startsWith('-')) host += /^-[bcDEeFIiJLlmOopQRSWw]$/.test(args[host]) ? 2 : 1;
    found.push(...inner(args.slice(host + 1).join(' ')));
  } else if (name === 'find') {
    args.forEach((a, i) => { if (/^-(exec|execdir|ok|okdir)$/.test(a)) found.push(...analyze({ words: args.slice(i + 1), dyn: new Set(), redirects: [], stdin: '' }, ctx, depth + 1)); });
    if (args.includes('-delete') && args.some((a) => /\.factory/.test(a))) found.push({ tool: 'other', cls: 'danger', reason: 'This deletes files in .factory.' });
  } else if (CODE.test(name)) {
    const code = [...args, cmd.stdin].join(' ');
    found.push(...unknown(code));
    if (/\.factory\/(tools\.json|team\.json|chain\.jsonl|commands\.jsonl|agents\.jsonl|checks\.json)/.test(code)) found.push({ tool: 'other', cls: 'change', ask: true, reason: 'This code touches the rule or history files in .factory.' });
  }

  if (!found.length) found.push({ tool: 'other', cls: 'local', clean: false, filter: !writes && clean && isFilter(cmd, name, args) });
  return found;
}

export function classify(command, cwd = '') {
  const { cmds, bad, tricky } = split(command);
  const ctx = { text: command, bad, inFactory: /(^|\/)\.factory(\/|$)/.test(cwd) || /\b(cd|pushd)\s+\S*\.factory/.test(command) };
  const parts = cmds.flatMap((c) => analyze(c, ctx));
  if (ctx.bad) for (const n of mentioned(command)) parts.push({ tool: toolOf(n), cls: 'unknown', ask: true, reason: 'The command cannot be read for certain.' });
  return { parts, tricky: tricky || ctx.bad, words: cmds.map((c) => c.words.join(' ')).join('\n') };
}

// ---------- the decision ----------
const RANK = { allow: 0, none: 1, ask: 2, deny: 3 };
export function decide(command, who, { rules, blocked = [] }, cwd) {
  const { parts, tricky, words: plain } = classify(command, cwd);
  const judge = (p) => {
    const say = (said, reason) => ({ said, reason });
    if (p.cls === 'danger') return say('deny', p.reason ?? `Role Book never allows this ${p.tool} command: it can destroy data, skip a review or print a key. The user can run it.`);
    const level = rules[p.tool]?.[who] ?? 'ask';
    if (level === 'off') return say('deny', `Role Book: ${who} may not use ${p.tool === 'other' ? 'the shell' : p.tool}. The user sets this on the Tools page.`);
    if (p.ask && !(level === 'read' && p.tool !== 'other')) return say('ask', p.reason); // "read only" stays stricter than a question
    if (p.filter) return say('allow');
    if (p.tool === 'other' || p.cls === 'local') return say('none');
    if (p.cls === 'read') return say(p.clean ? 'allow' : 'none', `Role Book: this only reads with ${p.tool}.`);
    if (level === 'read') return say('deny', `Role Book: ${who} may only read with ${p.tool}. This command changes something, or it is not known.`);
    if (level === 'ask') return say('ask', `Role Book: ${who} changes something with ${p.tool}.`);
    return say('none');
  };
  let worst = { said: 'allow' };
  for (const one of parts.map(judge)) if (RANK[one.said] > RANK[worst.said] || (one.said === worst.said && !worst.reason)) worst = one;
  // "allow" skips Claude Code's own question, so it needs a known read and nothing unclear.
  if (worst.said === 'allow' && (tricky || !parts.some((p) => p.cls === 'read'))) worst = { said: 'none' };
  const hit = blocked.find((t) => [command, plain].some((s) => s.toLowerCase().includes(t.toLowerCase())));
  if (hit) worst = { said: 'deny', reason: `Role Book: the user blocked "${hit}" in commands.` };
  const has_ = (...list) => parts.some((p) => list.includes(p.cls));
  return {
    said: worst.said, reason: worst.said === 'none' ? undefined : worst.reason,
    tools: [...new Set(parts.map((p) => p.tool).filter((t) => t !== 'other'))],
    kind: has_('danger') ? 'danger' : has_('change', 'unknown') ? 'change' : has_('read') ? 'read' : 'other',
  };
}
