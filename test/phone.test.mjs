// The phone run with fake programs: no simulator and no emulator is ever started here.
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { addRecord } from '../scripts/chain.mjs';
import { activeRun, load, readChecks } from '../scripts/core.mjs';
import { runPhone } from '../scripts/phone.mjs';
import { decide, readRules } from '../scripts/rules.mjs';

const ROOT = join(import.meta.dirname, '..');
const PNG = Buffer.from('89504e470d0a1a0a0000000d', 'hex');
const dirs = [];
const temp = () => { const d = mkdtempSync(join(tmpdir(), 'phone-')); dirs.push(d); return d; };
const put = (dir, file, value) => { const p = join(dir, file); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)); };
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

test('a phone check needs an app inside the tree and a plain id', () => {
  const dir = temp();
  const good = { name: 'n', command: 'c', phone: 'ios', app: 'build/A.app', id: 'com.example.a' };
  const read = (change) => { put(dir, '.factory/checks.json', { checks: [{ ...good, ...change }] }); return readChecks(dir)[0]; };
  assert.deepEqual([read({}).phone, read({}).app, read({}).id], ['ios', 'build/A.app', 'com.example.a']);
  for (const bad of [{ phone: 'watch' }, { phone: '' }, { app: undefined }, { id: undefined }, { app: '/tmp/A.app' }, { app: '../A.app' }, { app: 'a/../../b' }, { id: '-rf' }, { id: 'a b' }, { id: 'a;reboot' }, { id: ['a'] }, { phone: undefined }]) {
    assert.throws(() => read(bad), /badly formed/, JSON.stringify(bad));
  }
});

// A fake simulator. `crash`: the app is gone after it started.
function fakeIos({ crash = false, booted = false, missing = false, device = true } = {}) {
  const calls = [];
  const exec = async (cmd, args) => {
    calls.push(args.slice(1).join(' '));
    const out = (text = '', code = 0) => ({ code, out: text, err: '' });
    if (missing) return { code: 127, out: '', err: 'spawn xcrun ENOENT' };
    if (args[1] === 'list') return out(JSON.stringify({
      devices: { x: [{ name: 'My iPhone', udid: 'USER', state: 'Booted' }, ...(device ? [{ name: 'Role Book iPhone', udid: 'RB', state: booted ? 'Booted' : 'Shutdown' }] : [])] },
      // As Xcode gives them: the newest iPhone first, and a runtime of one special model with the same version.
      runtimes: [{ identifier: 'com.apple.CoreSimulator.SimRuntime.iOS-26-1-iPhone19-4', version: '26.1', isAvailable: true, supportedDeviceTypes: [{ identifier: 'DUO', productFamily: 'iPhone' }] },
        { identifier: 'com.apple.CoreSimulator.SimRuntime.iOS-18-0', version: '18.0', isAvailable: true, supportedDeviceTypes: [{ identifier: 'OLD', productFamily: 'iPhone' }] },
        { identifier: 'com.apple.CoreSimulator.SimRuntime.iOS-26-1', version: '26.1', isAvailable: true, supportedDeviceTypes: [{ identifier: 'PAD', productFamily: 'iPad' }, { identifier: 'NEW', productFamily: 'iPhone' }, { identifier: 'ELEVEN', productFamily: 'iPhone' }] }] }));
    if (args[1] === 'create') return out('RB\n');
    if (args[1] === 'launch') return out('com.example.a: 77\n');
    if (args.includes('launchctl')) return out(crash ? '-\t0\tUIKitApplication:com.example.a[1][rb]\n' : '77\t0\tUIKitApplication:com.example.a[1][rb]\n');
    if (args.includes('log')) return out(`hello from the app\ntoken=abc123secret\n`);
    if (args[1] === 'io') writeFileSync(args.at(-1), PNG);
    return out();
  };
  return { exec, calls };
}
const check = { phone: 'ios', app: 'build/A.app', id: 'com.example.a', timeout: 60 };
const tree = () => { const t = temp(); mkdirSync(join(t, 'build/A.app'), { recursive: true }); return t; };
const run = (fake, more = {}, at = tree()) => runPhone({ ...check, ...more }, at, join(temp(), 's.png'), { exec: fake.exec, wait: async () => {} });

test('iOS: green with a picture, and only its own device is booted and shut down', async () => {
  const fake = fakeIos();
  const result = await run(fake);
  assert.equal(result.ok, true, result.tail);
  assert.equal(result.device, 'Role Book iPhone');
  assert.match(result.tail, /still ran after 5 seconds[\s\S]*hello from the app/);
  assert.doesNotMatch(result.tail, /abc123secret/);
  assert.ok(!fake.calls.some((c) => c.includes('USER') || / all\b/.test(c)));
  assert.deepEqual(fake.calls.slice(-2), ['terminate RB com.example.a', 'shutdown RB']);
  const running = fakeIos({ booted: true });
  await run(running);
  assert.ok(!running.calls.some((c) => c.startsWith('shutdown') || c.startsWith('boot ')), 'a booted device is not shut down');
  const none = fakeIos({ device: false });
  await run(none);
  assert.ok(none.calls.includes('create Role Book iPhone NEW com.apple.CoreSimulator.SimRuntime.iOS-26-1'), none.calls.join('\n'));
});

test('iOS: a crash, no Xcode, a time limit and Ctrl+C are failed checks, and what was started is stopped', async () => {
  const crash = fakeIos({ crash: true });
  const bad = await run(crash);
  assert.equal(bad.ok, false);
  assert.match(bad.tail, /stopped after it started[\s\S]*hello/);
  assert.ok(!crash.calls.some((c) => c.startsWith('io ')));
  assert.equal(crash.calls.at(-1), 'shutdown RB');
  assert.match((await run(fakeIos({ missing: true }))).tail, /^Xcode is not installed/);
  const slow = fakeIos();
  const boot = slow.exec;
  slow.exec = async (cmd, args) => { if (args[1] === 'bootstatus') await new Promise((r) => { setTimeout(r, 60); }); return boot(cmd, args); };
  assert.match((await run(slow, { timeout: 0.05 })).tail, /time limit/);
  assert.equal(slow.calls.at(-1), 'shutdown RB');
  const stop = new AbortController();
  const stopped = fakeIos();
  const inner = stopped.exec;
  const result = await runPhone(check, tree(), join(temp(), 's.png'), { signal: stop.signal, wait: async () => stop.abort(), exec: inner });
  assert.match(result.tail, /was stopped/);
  assert.equal(stopped.calls.at(-1), 'shutdown RB');
});

test('the app must be inside the work tree, also after links', async () => {
  const at = tree();
  const out = tree();
  symlinkSync(join(out, 'build/A.app'), join(at, 'build/Out.app'));
  const fake = fakeIos();
  assert.match((await run(fake, { app: 'build/Out.app' }, at)).tail, /outside the work tree/);
  assert.match((await run(fake, { app: 'build/No.app' }, at)).tail, /did not make/);
  assert.equal(fake.calls.length, 0, 'nothing is started');
});

test('Android: its own read-only emulator, and only that one is stopped', async () => {
  const sdk = temp();
  put(sdk, 'platform-tools/adb', ''); put(sdk, 'emulator/emulator', '');
  const at = temp();
  put(at, 'app.apk', 'x');
  const fake = ({ avds = 'Pixel\n', crash = false, offline = false } = {}) => {
    const calls = []; const kills = []; let pids = 0, looks = 0, nets = 0;
    const exec = (cmd, args, how = {}) => {
      calls.push(args.join(' '));
      if (how.background) { let end; const done = new Promise((r) => { end = r; }); return { done, output: () => '', kill: (s) => { kills.push(s); end({ code: 0 }); } }; }
      let out = '';
      if (args[0] === '-list-avds') out = `INFO | storing crashdata\n${avds}`;
      if (args[0] === 'devices') out = 'List of devices attached\nemulator-5680\tdevice\n';
      if (args.includes('sys.boot_completed')) out = '1\n';
      if (args.includes('pidof')) out = crash && pids++ ? '' : '4321\n';
      // The window of the app is in front only at the third look, as on a cold emulator.
      if (args.includes('connectivity')) out = `Active default network: ${offline ? 'none' : ['none', '100', 'none'][nets++] ?? '101'}\n`;
      else if (args.includes('dumpsys')) out = `  mCurrentFocus=Window{1 u0 ${looks++ < 2 ? 'NotificationShade' : 'com.example.a/com.example.a.Main'}}\n`;
      // Much of the log of a real phone only names the app: it must not push the crash out of the proof.
      if (args.includes('logcat') && args.includes('-d')) out = `E/AndroidRuntime( 4321): java.lang.IllegalStateException: boom\n${'D/Launcher( 9): onPackageAdded com.example.a\n'.repeat(60)}`;
      if (args.includes('pull')) writeFileSync(args.at(-1), PNG);
      return Promise.resolve({ code: 0, out, err: '' });
    };
    return { exec, calls, kills };
  };
  const go = (f) => runPhone({ phone: 'android', app: 'app.apk', id: 'com.example.a', timeout: 300 }, at, join(temp(), 's.png'), { exec: f.exec, wait: async () => {}, env: { ANDROID_HOME: sdk } });
  const good = fake();
  const result = await go(good);
  assert.equal(result.ok, true, result.tail);
  const start = good.calls.find((c) => c.startsWith('-avd'));
  assert.match(start, /^-avd Pixel -port \d+ -read-only -no-snapshot-save -no-window/);
  const serial = `emulator-${/-port (\d+)/.exec(start)[1]}`;
  assert.notEqual(serial, 'emulator-5680');
  assert.ok(good.calls.filter((c) => !/^(-list-avds|devices|-avd)/.test(c)).every((c) => c.startsWith(`-s ${serial} `)), good.calls.join('\n'));
  assert.deepEqual(good.kills, ['SIGTERM']);
  const at_ = (word) => good.calls.findIndex((c) => c.includes(word));
  assert.ok(at_('hide_error_dialogs') > 0 && at_('hide_error_dialogs') < at_(' monkey '), 'no system dialog over the app');
  assert.equal(good.calls.filter((c) => c.includes('dumpsys connectivity')).length, 10, 'the first network is lost: waits until the second one stays');
  assert.ok(good.calls.findLastIndex((c) => c.includes('dumpsys connectivity')) < at_(' install '));
  assert.equal(good.calls.filter((c) => c.includes('dumpsys window')).length, 3, 'waits for the window of the app');
  assert.ok(at_('screencap') > good.calls.findLastIndex((c) => c.includes('dumpsys window')));
  assert.doesNotMatch(result.tail, /network/);
  const offline = await go(fake({ offline: true }));
  assert.equal(offline.ok, true, 'an app can work offline');
  assert.match(offline.tail, /^Installed and started on Pixel \(emulator-\d+\), without a network\./);
  const crashed = fake({ crash: true });
  assert.match((await go(crashed)).tail, /may have crashed\.\nE\/AndroidRuntime\( 4321\): java\.lang\.IllegalStateException: boom$/);
  assert.deepEqual(crashed.kills, ['SIGTERM']);
  assert.match((await go(fake({ avds: '' }))).tail, /^No Android device: make one in Android Studio/);
});

// The whole way through check.mjs, with a fake xcrun first in the PATH.
test('check.mjs: a phone check writes the picture and the proof, and the page may open that picture', async () => {
  const dir = temp();
  const bin = temp();
  writeFileSync(join(bin, 'xcrun'), `#!${process.execPath}
const a = process.argv.slice(3), fs = require('node:fs');
const say = (t) => process.stdout.write(t);
fs.appendFileSync(${JSON.stringify(join(bin, 'calls'))}, a.join(' ') + '\\n');
if (a[0] === 'list') say(JSON.stringify({ devices: { x: [{ name: 'Role Book iPhone', udid: 'RB', state: 'Shutdown' }] } }));
if (a[0] === 'launch') say('com.example.a: 77');
if (a.includes('launchctl')) say(fs.existsSync('crash') ? '' : '77\\t0\\tUIKitApplication:com.example.a[1][rb]');
if (a[0] === 'io') fs.writeFileSync(a.at(-1), Buffer.from('${PNG.toString('hex')}', 'hex'));
`);
  chmodSync(join(bin, 'xcrun'), 0o755);
  const env = { ...process.env, PATH: bin + delimiter + process.env.PATH, FACTORY_NO_OPEN: '1', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@e.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@e.com', GIT_CONFIG_GLOBAL: '/dev/null' };
  const node = (script, ...args) => new Promise((done) => { execFile(process.execPath, [join(ROOT, 'scripts', script), ...args], { cwd: dir, env }, (err, out, bad) => done({ code: err?.code ?? 0, out: out + bad })); });
  const git = (...a) => execFileSync('git', a, { cwd: dir, env, stdio: 'pipe' });
  await node('factory.mjs', 'init', 'new', 'App');
  put(dir, '.gitignore', '.factory/\ndocs/\nbuild/\n');
  git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'start');
  put(dir, '.factory/checks.json', { checks: [{ name: 'iPhone', command: 'mkdir -p build/A.app', phone: 'ios', app: 'build/A.app', id: 'com.example.a' }] });
  addRecord(dir, { action: 'approve', run: '001-new', step: 'ci' }, ['.factory/checks.json']);
  const good = await node('check.mjs', 'S-1');
  assert.equal(good.code, 0, good.out);
  const proofAt = join(dir, '.factory/001-new/proof/S-1.json');
  const [row] = JSON.parse(readFileSync(proofAt, 'utf8')).checks;
  assert.deepEqual([row.exit, row.shot, row.device], [0, 'docs/shots/S-1/ios.png', 'Role Book iPhone']);
  assert.deepEqual(readFileSync(join(dir, row.shot)), PNG);
  assert.equal(activeRun(load(dir)).steps.size?.files_approved, undefined, 'the picture is not an approved file');

  put(dir, 'docs/shots/S-2/ios.png', PNG);
  const server = spawn(process.execPath, [join(ROOT, 'scripts/server.mjs'), dir], { env, stdio: 'ignore' });
  try {
    for (let i = 0; i < 100 && !existsSync(join(dir, '.factory/local.json')); i++) await new Promise((r) => { setTimeout(r, 100); });
    const { port, token } = JSON.parse(readFileSync(join(dir, '.factory/local.json'), 'utf8'));
    const status = async (path) => (await fetch(`http://127.0.0.1:${port}/file?path=${path}`, { headers: { 'x-factory-token': token } })).status;
    assert.equal(await status(row.shot), 200);
    assert.equal(await status('docs/shots/S-2/ios.png'), 404, 'a picture that no proof names stays closed');
  } finally { server.kill(); }

  // Ctrl+C in the middle of the run: the simulator that was booted is shut down, and no proof is written.
  const calls = () => readFileSync(join(bin, 'calls'), 'utf8');
  writeFileSync(join(bin, 'calls'), '');
  rmSync(proofAt);
  const stopped = spawn(process.execPath, [join(ROOT, 'scripts/check.mjs'), 'S-1'], { cwd: dir, env, stdio: 'ignore' });
  const exited = new Promise((r) => { stopped.on('exit', r); });
  for (let i = 0; i < 100 && !calls().includes('launch RB'); i++) await new Promise((r) => { setTimeout(r, 100); });
  stopped.kill('SIGINT');
  assert.equal(await exited, 1);
  assert.match(calls(), /terminate RB com\.example\.a\nshutdown RB\n$/);
  assert.ok(!existsSync(proofAt));

  put(dir, 'crash', ''); git('add', 'crash'); git('commit', '-qm', 'crash');
  const bad = await node('check.mjs', 'S-1');
  assert.equal(bad.code, 1, bad.out);
  assert.ok(!existsSync(join(dir, row.shot)), 'the old picture is gone');
});

test('commands for phones: looking is free, wiping and a shell on the device are never allowed', () => {
  const rules = readRules(temp());
  for (const [command, kind, said] of [
    ['xcrun simctl list devices', 'read', 'none'], ['adb devices -l', 'read', 'allow'], ['emulator -list-avds', 'read', 'allow'], ['adb -s emulator-5554 exec-out screencap -p', 'read', 'allow'], ['xcrun simctl io booted screenshot -', 'read', 'none'],
    ['xcrun simctl boot X', 'change', 'ask'], ['xcrun simctl install booted A.app', 'change', 'ask'], ['xcrun simctl launch booted a.b', 'change', 'ask'], ['adb install a.apk', 'change', 'ask'], ['emulator -avd Pixel', 'change', 'ask'],
    ['xcrun simctl erase all', 'danger', 'deny'], ['xcrun simctl delete X', 'danger', 'deny'], ['xcrun simctl shutdown all', 'danger', 'deny'], ['xcrun simctl uninstall booted a.b', 'danger', 'deny'], ['adb uninstall a.b', 'danger', 'deny'], ['adb shell rm -rf /sdcard', 'danger', 'deny'], ['adb -s x shell', 'danger', 'deny'], ["adb exec-out 'screencap -p; rm -rf /'", 'danger', 'deny'], ['emulator -avd P -wipe-data', 'danger', 'deny'],
    ['xcrun simctl spawn booted git push --force', 'danger', 'deny'],
    // Options before the program, two commands in one, and pictures that write over a file.
    ['xcrun simctl --set X spawn booted git push --force', 'danger', 'deny'], ['xcrun simctl --profiles=P spawn booted git push --force', 'danger', 'deny'],
    ['xcrun simctl spawn -s booted git push --force', 'danger', 'deny'], ['xcrun simctl spawn -w --arch arm64 booted git push --force', 'danger', 'deny'], ['xcrun simctl --profiles P erase all', 'danger', 'deny'],
    ['xcrun simctl spawn --new booted git push --force', 'change', 'ask'], ['xcrun simctl --new X erase all', 'change', 'ask'],
    ['adb wait-for-device shell rm -rf /sdcard', 'danger', 'deny'], ['adb -s e wait-for-usb-device uninstall a.b', 'danger', 'deny'], ['adb wait-for-device', 'read', 'allow'], ['adb wait-for-device install a.apk', 'change', 'ask'],
    ['xcrun simctl io booted screenshot src/app.png', 'change', 'ask'], ['xcrun simctl io booted screenshot src/app.png -', 'change', 'ask'], ['xcrun simctl io booted screenshot --type=png -', 'read', 'none'], ['adb pull /sdcard/x .factory/.', 'danger', 'deny'], ['xcrun simctl io booted screenshot .factory/tools.json', 'danger', 'deny'], ['xcrun simctl io booted recordVideo --force .factory/chain.jsonl', 'danger', 'deny'],
    ['xcrun simctl launch --stdout=.factory/tools.json booted a.b', 'danger', 'deny'], ['adb pull /sdcard/x .factory/tools.json', 'danger', 'deny'],
  ]) {
    const d = decide(command, 'DEV', rules);
    assert.deepEqual([d.kind, d.said], [kind, said], command);
  }
  assert.equal(decide('cd .factory && adb pull /sdcard/tools.json', 'DEV', rules).said, 'deny');
  const shut = { ...rules, rules: { ...rules.rules, phones: { ...rules.rules.phones, DEV: 'read' } } };
  for (const c of ['xcrun simctl --new X boot Y', 'xcrun simctl spawn --new booted ls']) assert.equal(decide(c, 'DEV', shut).said, 'deny', c);
  // An option that nobody knows is asked, also when phones are allowed.
  const open = { ...rules, rules: { ...rules.rules, phones: { ...rules.rules.phones, DEV: 'allow' } } };
  assert.equal(decide('xcrun simctl spawn --new booted git push --force', 'DEV', open).said, 'ask');
});
