// The guard of the Bash tool: what a command does, what each role may do, what is saved, and the logs of the checks.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { addRecord, change, readChain } from '../scripts/chain.mjs';
import { classify, decide, hide, readCommands, readRules, saveRules } from '../scripts/rules.mjs';
import { readAgents, readTeam, saveTeam } from '../scripts/team.mjs';

const ROOT = join(import.meta.dirname, '..');
const GUARD = join(ROOT, 'scripts/guard.mjs');
const dirs = [];
const temp = () => { const d = mkdtempSync(join(tmpdir(), 'guard-')); dirs.push(d); return d; };
const put = (dir, file, value) => { const p = join(dir, file); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof value === 'string' ? value : JSON.stringify(value)); };
function project() {
  const dir = temp();
  put(dir, '.factory/state.json', { app: 'x', runs: [{ id: '001-new', track: 'new', title: 't', steps: {} }] });
  put(dir, '.factory/.gitignore', 'local.json\n');
  return dir;
}
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

const env = { ...process.env, CLAUDE_PROJECT_DIR: '' };
function guard(cwd, command, extra = {}, more = {}) {
  const input = { hook_event_name: 'PreToolUse', tool_name: 'Bash', cwd, tool_use_id: 'toolu_1', tool_input: { command }, ...extra };
  const run = spawnSync(process.execPath, [GUARD], { input: JSON.stringify(input), encoding: 'utf8', env: { ...env, ...more } });
  assert.equal(run.status, 0, run.stderr);
  return run.stdout ? JSON.parse(run.stdout).hookSpecificOutput : null;
}
const DEFAULT = readRules('/nowhere');
const said = (command, who = 'DEV', rules = DEFAULT) => decide(command, who, rules).said;

// command | kind | Claude, DEV | TL | PM
const TABLE = `
git status | read | allow | allow | deny
git -C x log --oneline -5 | read | allow | allow | deny
git diff HEAD~1 | grep foo | head -5 | read | allow | allow | deny
git add -A | other | none | none | deny
git commit -m "fix: don't push" | other | none | none | deny
git push | change | ask | ask | deny
git -C x push origin main | change | ask | ask | deny
/usr/bin/git push | change | ask | ask | deny
git remote add o u | change | ask | ask | deny
git push --force | danger | deny | deny | deny
git push -uf origin main | danger | deny | deny | deny
git push origin +main | danger | deny | deny | deny
git push origin :old | danger | deny | deny | deny
git push --force-with-lease=main | danger | deny | deny | deny
git frobnicate | change | ask | ask | deny
git -c alias.p=push p | change | ask | ask | deny
gh pr list --repo o/r | read | allow | allow | deny
gh api repos/o/r/pulls | read | allow | allow | deny
gh api repos/o/r/issues -f title=x | change | ask | ask | deny
gh pr create --fill | change | ask | ask | deny
gh -R o/r pr merge 3 | danger | deny | deny | deny
gh repo delete o/r --yes | danger | deny | deny | deny
gh auth token | danger | deny | deny | deny
gh api -X DELETE repos/o/r | danger | deny | deny | deny
gcloud run services list --project p | read | allow | allow | deny
gcloud run deploy api | change | ask | deny | deny
gcloud projects delete p | danger | deny | deny | deny
gcloud secrets versions access latest --secret=k | danger | deny | deny | deny
gcloud auth print-access-token | danger | deny | deny | deny
aws s3 ls | read | allow | allow | deny
aws --profile p ec2 describe-instances | read | allow | allow | deny
aws s3 cp a s3://b/ | change | ask | deny | deny
aws --profile p s3 rm s3://b --recursive | danger | deny | deny | deny
aws s3 rb s3://b | danger | deny | deny | deny
aws ec2 terminate-instances --instance-ids i | danger | deny | deny | deny
aws secretsmanager get-secret-value --secret-id k | danger | deny | deny | deny
aws ssm get-parameter --name k --with-decryption | danger | deny | deny | deny
az group list | read | allow | allow | deny
az group delete -n x | danger | deny | deny | deny
docker ps | read | allow | allow | deny
docker build -t x . | change | ask | ask | deny
docker system prune -af | danger | deny | deny | deny
docker volume rm v | danger | deny | deny | deny
docker compose -f c.yml down -v | danger | deny | deny | deny
kubectl -n x get pods | read | allow | allow | deny
kubectl apply -f k.yaml | change | ask | deny | deny
kubectl -n x delete pod p | danger | deny | deny | deny
kubectl get secret k -o yaml | danger | deny | deny | deny
terraform plan | read | allow | allow | deny
terraform apply | change | ask | deny | deny
terraform -chdir=i apply -auto-approve | danger | deny | deny | deny
terraform destroy | danger | deny | deny | deny
npm test | other | none | none | deny
npm ci && npm run build | other | none | none | deny
npm publish | change | ask | ask | deny
pnpm run deploy:prod | change | ask | ask | deny
yarn release | change | ask | ask | deny
npm install product-kit | other | none | none | deny
ls -la && echo done | other | none | none | deny
cat .env | danger | deny | deny | deny
cat .env.example | other | none | none | deny
printenv | danger | deny | deny | deny
env | sort | danger | deny | deny | deny
echo x > .factory/tools.json | danger | deny | deny | deny
echo x | tee -a .factory/chain.jsonl | danger | deny | deny | deny
sed -i '' s/a/b/ .factory/commands.jsonl | danger | deny | deny | deny
rm -rf .factory | danger | deny | deny | deny
cp /tmp/x ./.factory/tools.json | danger | deny | deny | deny
cp /tmp/tools.json .factory/x/.. | danger | deny | deny | deny
cp /tmp/x .factory/x/../tools.json | danger | deny | deny | deny
cp -t .factory /tmp/tools.json | danger | deny | deny | deny
mv --target-directory=.factory /tmp/tools.json | danger | deny | deny | deny
cd .factory && cp /tmp/tools.json . | danger | deny | deny | deny
cd .factory && cp /tmp/tools.json $PWD | danger | deny | deny | deny
cd .factory && mv /tmp/tools.json ./ | danger | deny | deny | deny
cd .factory && rsync -a /tmp/x/ . | danger | deny | deny | deny
cd .factory && install /tmp/tools.json . | danger | deny | deny | deny
cd .factory && ln -sf /tmp/tools.json | danger | deny | deny | deny
cd .factory/r1 && cp /tmp/tools.json .. | danger | deny | deny | deny
cp .factory/tools.json /tmp/x | other | none | none | deny
cp --target=.factory /tmp/tools.json | danger | deny | deny | deny
mv --target-dir .factory /tmp/chain.jsonl | danger | deny | deny | deny
cd .factory && cp /tmp/x $PWD/tools.json | danger | deny | deny | deny
cd .factory && echo x > "$PWD"/chain.jsonl | danger | deny | deny | deny
cd .factory && cp /tmp/tools.json "$(pwd)" | danger | deny | deny | deny
cd .factory && cp /tmp/tools.json \`pwd\` | danger | deny | deny | deny
cd .factory && cp /tmp/tools.json ~+ | danger | deny | deny | deny
cd .factory && cp /tmp/tools.json /$PWD | danger | deny | deny | deny
cd .factory && cp /tmp/tools.json "/$(pwd)" | danger | deny | deny | deny
cd .factory && echo x > /$PWD/chain.jsonl | danger | deny | deny | deny
cd .factory && cp /tmp/x notes.md | other | none | none | deny
cd .factory && cp /tmp/x /proc/self/cwd/tools.json | danger | deny | deny | deny
cd .factory && cp x "/tmp/my notes.md" | other | none | none | deny
cd .factory && mv /tmp/x tools.json | danger | deny | deny | deny
echo {} > .factory/checks.json | change | ask | ask | deny
cat .factory/tools.json | other | none | none | deny
`.trim().split('\n').map((line) => line.split(' | ')).map((c) => [c.slice(0, -4).join(' | '), ...c.slice(-4)]);

test('each command has a class and a decision for each role', () => {
  for (const [command, kind, dev, tl, pm] of TABLE) {
    for (const [who, want] of [['Claude', dev], ['DEV', dev], ['OPS', dev], ['TL', tl], ['QA', tl], ['SEC', tl], ['PM', pm], ['UX', pm]]) {
      const d = decide(command, who, DEFAULT);
      assert.deepEqual([d.said, d.kind], [want, kind], `${who}: ${command}`);
    }
  }
});

test('a push or a danger cannot hide behind the shell', () => {
  const pushes = ['cd a && git push', 'true; git push', 'false || git push', 'ls | git push', 'git status & git push', 'git status\ngit push', '(git push)', '{ git push; }', 'echo $(git push)', 'echo "`git push`"', 'x="$(git push)"',
    'diff <(git push) a', 'if true; then git push; fi', 'case a in a) git push;; esac', 'FOO=1 git push', 'sudo -u me git push', 'env A=1 git push', 'time nohup git push', 'timeout 10 git push', 'echo a | xargs git push', 'sh -c "git push"', 'bash -lc \'cd x && git push\'',
    'eval "git push"', 'bash <<EOF\ngit push\nEOF', 'bash <<< "git push"', 'echo "git push" | sh', 'ssh host git push', 'find . -exec git push \\;', 'g\\it push', "g'i't pu\"sh\"", 'GIT push', 'G=git; $G push', '$(which git) push', 'git $CMD', 'git {push,}',
    'node -e "require(\'child_process\').execSync(\'git push\')"', 'git rebase -x "git push" main', 'git submodule foreach "git push"', 'npx git push', 'watch "git push"', 'git push 2>&1 | tail -3', 'git>out push', 'docker run img -- git push', 'git \\\npush', 'alias p="git push"', 'GIT_SSH_COMMAND="git push" git log'];
  for (const command of pushes) assert.match(said(command), /^(ask|deny)$/, command);
  for (const command of ['sh -c "git push -f"', 'x=$(gh auth token)', '$G push --force # git', 'echo a | xargs kubectl delete pod', 'bash -c "cd x && terraform destroy"', 'cat < .env', 'sudo env']) assert.equal(said(command), 'deny', command);
});

test('allow only for a clear read', () => {
  for (const command of ['git status > f', 'git log $(cat x)', 'git log "$REV"', 'X=1 git status', 'sudo git status', 'git -c core.pager=x log', 'git status && ls', 'git status | cat ~/.aws/credentials', 'git status; head /etc/passwd', 'git log | grep -r x', 'gh pr list | jq -n env',
    'git log | sort -o f', './git status', 'aws s3 ls --endpoint-url http://evil', 'kubectl --kubeconfig k get pods', 'git diff --output=f', 'git status <(true)', 'echo hi']) assert.notEqual(said(command), 'allow', command);
  for (const command of ['git status 2>/dev/null', 'git status && git log | head -20', 'gh run list | jq \'.[0]\'', "git log --grep='a;b|c' | wc -l"]) assert.equal(said(command), 'allow', command);
  // The standard commit message form of Claude Code is not a push.
  assert.equal(said('git commit -m "$(cat <<\'EOF\'\nDon\'t git push (yet)\nEOF\n)"'), 'none');
  assert.equal(said('cat > notes.md <<EOF\ngit push --force\nEOF'), 'none');
});

test('levels, blocked texts and unreadable commands', () => {
  const rules = structuredClone(DEFAULT);
  rules.rules.git.DEV = 'allow';
  rules.rules.gh.DEV = 'read';
  assert.deepEqual(['git push', 'git push -f', 'git status', 'gh pr create', 'gh pr list'].map((c) => said(c, 'DEV', rules)), ['none', 'deny', 'allow', 'deny', 'allow']);
  assert.equal(said('git push "origin'), 'ask');
  rules.blocked = ['prod-db'];
  assert.equal(said('psql -h PROD-DB', 'DEV', rules), 'deny');
  assert.equal(said("psql -h prod'-'db", 'DEV', rules), 'deny');
  assert.ok(classify('x '.repeat(1e5)).parts.length);
});

test('keys are hidden', () => {
  const key = `ghp_${'a'.repeat(36)}`;
  for (const text of [`echo ${key}`, 'curl -H "Authorization: Bearer abc.def"', 'cmd --password hunter2x', 'cmd --token=hunter2x', 'mysql -u a -phunter2x db', 'API_KEY=hunter2x run', 'export DB_PASSWORD="hunter2x y"', 'git clone https://me:hunter2x@host/r', '{"client_secret": "hunter2x"}']) {
    const out = hide(text);
    assert.doesNotMatch(out, /hunter2x|abc\.def|aaaaaaaaaa/, out);
    assert.match(out, /hidden/i);
  }
  assert.equal(hide('mkdir -p build && find . -print'), 'mkdir -p build && find . -print');
});

test('rules: saved by the page is mine, edited by hand is ignored', () => {
  const dir = project();
  assert.deepEqual([readRules(dir).mine, readRules(dir).edited], [false, false]);
  for (const bad of [null, { x: 1 }, { rules: { git: { DEV: 'yes' } } }, { rules: { nope: {} } }, { rules: { git: { BOSS: 'off' } } }, { blocked: [''] }, { blocked: 'x' }]) assert.throws(() => saveRules(dir, bad), (err) => err.constructor.name === 'UserError', JSON.stringify(bad));
  saveRules(dir, { rules: { git: { DEV: 'off' } }, blocked: ['prod'] });
  let now = readRules(dir);
  assert.deepEqual([now.mine, now.edited, now.rules.git.DEV, now.rules.git.TL, now.blocked], [true, false, 'off', 'ask', ['prod']]);
  assert.equal(readChain(dir).at(-1).action, 'tools');
  saveRules(dir, { rules: { gh: { DEV: 'read' } } });
  now = readRules(dir);
  assert.deepEqual([now.rules.git.DEV, now.rules.gh.DEV, now.blocked], ['off', 'read', ['prod']]);
  put(dir, '.factory/tools.json', { rules: { git: { DEV: 'allow' } }, blocked: [] });
  now = readRules(dir);
  assert.deepEqual([now.mine, now.edited, now.rules.git.DEV], [false, true, 'ask']);
});

test('the hook: decides, saves start and end, and hides keys', () => {
  const dir = project();
  assert.equal(guard(dir, 'git status').permissionDecision, 'allow');
  const ask = guard(dir, 'git push https://u:hunter2x@h/r', { agent_type: 'rolebook:developer', tool_use_id: 't2' });
  assert.equal(ask.permissionDecision, 'ask'); assert.match(ask.permissionDecisionReason, /DEV changes something with git/);
  assert.equal(guard(dir, 'ls', { agent_type: 'Explore', tool_use_id: 't3' }), null);
  assert.equal(guard(dir, 'ls', { agent_type: 'rolebook:ux-designer', tool_use_id: 't4' }).permissionDecision, 'deny');
  const post = (id, extra) => guard(dir, 'x', { hook_event_name: 'PostToolUse', tool_use_id: id, duration_ms: 12, ...extra });
  assert.equal(post('toolu_1', { tool_response: { stdout: 'TOKEN=hunter2x\nclean', stderr: '', interrupted: false } }), null);
  post('t2', { hook_event_name: 'PostToolUseFailure', error: 'Exit code 128\nfatal: no', is_interrupt: false });
  post('t3', { tool_response: { stdout: Array.from({ length: 99 }, (_, i) => i).join('\n'), stderr: '' } });
  const rows = readCommands(dir);
  assert.deepEqual(rows.map((r) => [r.who, r.kind, r.said, r.ok, r.exit]), [['Claude', 'read', 'allow', true, 0], ['DEV', 'change', 'ask', false, 128], ['Claude', 'other', 'none', true, 0], ['UX', 'other', 'deny', undefined, undefined]]);
  assert.deepEqual([rows[0].step, rows[0].cwd, rows[0].ms, rows[0].tools], ['size', '.', 12, ['git']]);
  assert.equal(rows[2].tail.split('\n').length, 40);
  assert.doesNotMatch(readFileSync(join(dir, '.factory/commands.jsonl'), 'utf8'), /hunter2x/);
  assert.match(readFileSync(join(dir, '.factory/.gitignore'), 'utf8'), /^commands\.jsonl$/m);
});

test('the hook: silent outside a project, also works after cd, and in a work tree outside the folder', () => {
  const out = temp();
  assert.equal(guard(out, 'git push --force'), null);
  assert.equal(guard(out, 'git push', { tool_name: 'Read' }), null);
  const dir = project();
  assert.equal(guard(out, 'git push --force', {}, { CLAUDE_PROJECT_DIR: dir }).permissionDecision, 'deny');
  const git = (...a) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@e.com', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, stdio: 'pipe' });
  git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'start'); // .factory is in Git, so the work tree has a copy
  const tree = join(temp(), 'wt');
  git('worktree', 'add', '-q', '-b', 'b', tree);
  assert.equal(guard(tree, 'git push', { tool_use_id: 'w' }).permissionDecision, 'ask');
  assert.equal(readCommands(dir).length, 2);
  assert.ok(!existsSync(join(tree, '.factory/commands.jsonl')));
});

test('a broken guard closes only the guarded tools, and the log has a size limit', () => {
  const dir = project();
  const file = join(dir, '.factory/commands.jsonl');
  writeFileSync(file, `${JSON.stringify({ k: 'start', id: 'old', command: 'y'.repeat(1000) })}\n`.repeat(2100));
  guard(dir, 'ls');
  const data = readFileSync(file, 'utf8');
  assert.ok(data.length < 1.1e6 && data.startsWith('{') && data.includes('"toolu_1"'), String(data.length));
  symlinkSync('/dev/null/no', join(dir, '.factory/chain.jsonl'));
  mkdirSync(join(dir, '.factory/tools.json'));
  assert.ok(guard(dir, 'git status'), 'unreadable rules use the defaults');
  const copy = temp(); // guard.mjs without its modules
  writeFileSync(join(copy, 'guard.mjs'), readFileSync(GUARD));
  const broken = (command) => spawnSync(process.execPath, [join(copy, 'guard.mjs')], { input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Bash', cwd: dir, tool_input: { command } }), encoding: 'utf8', env });
  assert.match(broken('git push').stdout, /"deny"/);
  assert.equal(broken('ls').stdout, '');
});

test('check.mjs adds what is new in the log files', () => {
  const dir = project();
  const git = (...a) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@e.com', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, stdio: 'pipe' });
  put(dir, '.gitignore', '.factory/\nlogs/\n');
  put(dir, 'logs/server.log', 'ERROR old line\n');
  symlinkSync('/etc/hosts', join(dir, 'logs/out.log'));
  git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'start');
  const logs = [{ name: 'Server', file: 'logs/server.log', kind: 'server' }, { name: 'No file', file: 'logs/none.log', kind: 'app' }, { name: 'Link', file: 'logs/out.log', kind: 'app' }];
  const set = (value) => { put(dir, '.factory/checks.json', value); addRecord(dir, { action: 'approve' }, ['.factory/checks.json']); };
  set({ checks: [{ name: 'a', command: `echo ok >> logs/server.log; echo "TypeError: token=hunter2x ${'z'.repeat(500)}" >> logs/server.log` }], logs });
  const run = () => spawnSync(process.execPath, [join(ROOT, 'scripts/check.mjs'), 'S-1'], { cwd: dir, encoding: 'utf8' });
  const first = run();
  assert.equal(first.status, 0, first.stdout + first.stderr);
  const proof = JSON.parse(readFileSync(join(dir, '.factory/001-new/proof/S-1.json'), 'utf8'));
  const [server, none, link] = proof.logs;
  assert.deepEqual([proof.ok, server.lines, server.errors.length, server.tail[0], none.missing, link.missing, link.tail], [true, 2, 1, 'ok', true, true, []]);
  assert.match(server.errors[0], /^TypeError: token=\[hidden\] z+$/);
  assert.equal(server.errors[0].length, 400);
  appendFileSync(join(dir, 'logs/server.log'), 'x\n');
  set({ checks: [{ name: 'a', command: 'true' }], logs: [{ name: 'x', file: 'a', kind: 'nope' }] });
  assert.match(run().stderr, /bad logs/);
});

test('saving rules does not hide what the user did not see yet', () => {
  const dir = temp();
  mkdirSync(join(dir, '.factory'));
  const model = (n) => writeFileSync(join(dir, '.factory/model.json'), JSON.stringify({ app: n }));
  model('old');
  addRecord(dir, { action: 'changes', run: 'r', step: 's' }, []);
  model('new');
  saveRules(dir, { blocked: ['prod'] });
  assert.equal(change(dir, { kind: 'review', run: 'r', step: 's', input: { files: [] } }, {}).before.app, 'old');
  const saved = change(dir, null, { hash: readChain(dir).at(-1).hash });
  assert.deepEqual([saved.before, saved.after, saved.files.length], [{}, {}, 1]);
});

test('the team: only the page changes a model, and a wrong model is refused with the right one', () => {
  const dir = project();
  const start = (type, model, id = 'a1') => guard(dir, '', { tool_name: 'Agent', tool_use_id: id, tool_input: { subagent_type: type, description: 'Plan it', ...(model && { model }) } });
  assert.equal(start('rolebook:developer'), null); // the agent file already has the right one
  assert.equal(start('Explore', 'opus', 'x'), null);
  assert.equal(start('rolebook:developer', 'opus', 'a2').permissionDecision, 'deny');
  saveTeam(dir, { models: { DEV: 'haiku' } });
  assert.equal(readRules(dir).edited, false); // a record of the team does not spoil the rules
  assert.match(start('rolebook:developer', undefined, 'a3').permissionDecisionReason, /"model": "haiku"/);
  assert.equal(start('rolebook:developer', 'claude-haiku-5-5', 'a4'), null);
  const end = (id, tool_response) => guard(dir, '', { hook_event_name: 'PostToolUse', tool_name: 'Agent', tool_use_id: id, tool_input: { subagent_type: 'rolebook:developer' }, tool_response });
  end('a1', { resolvedModel: 'claude-sonnet-5-6', totalDurationMs: 61000, totalToolUseCount: 4 });
  end('a4', { agentId: 'bg7' }); // works in the background, the time comes when it stops
  guard(dir, '', { hook_event_name: 'SubagentStop', tool_name: undefined, agent_id: 'bg7', agent_type: 'rolebook:developer' });
  const rows = readAgents(dir);
  assert.deepEqual(rows.map((r) => [r.id, r.want, r.said, r.ok]), [['a1', 'sonnet', undefined, true], ['a2', 'sonnet', 'deny', undefined], ['a3', 'haiku', 'deny', undefined], ['a4', 'haiku', undefined, true]]);
  assert.ok(rows[0].ms === 61000 && rows[3].ms >= 0);
  assert.throws(() => saveTeam(dir, { models: { DEV: 'gpt' } }), /model/);
  assert.throws(() => saveTeam(dir, { models: { constructor: 'opus' } }), /role/);
  put(dir, '.factory/team.json', { models: { SEC: 'haiku' } });
  assert.deepEqual([readTeam(dir).edited, readTeam(dir).models.SEC], [true, 'opus']);
  assert.equal(guard(dir, 'echo x > .factory/team.json').permissionDecision, 'deny');
});
