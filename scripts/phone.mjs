// Runs a built phone app: install, start, look if it still runs after 5 seconds, take a picture.
// Used by check.mjs for a phone check. No shell: every value is one argument. It stops only what it started.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { hide } from './rules.mjs';

export const DEVICE = 'Role Book iPhone';
const SETTLE = 5000;
const UNDO = 60_000;

// One program. `background`: a handle to a program that goes on running.
function exec(cmd, args, { timeout, signal, background } = {}) {
  const child = spawn(cmd, args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  let err = '';
  // The whole log of an emulator (three buffers of 2 MiB) must fit: a crash is near its start.
  child.stdout.setEncoding('utf8').on('data', (c) => { out = (out + c).slice(-8e6); });
  child.stderr.setEncoding('utf8').on('data', (c) => { err = (err + c).slice(-20_000); });
  const kill = (how = 'SIGKILL') => { try { process.kill(-child.pid, how); } catch { child.kill(how); } };
  let grace;
  const done = new Promise((r) => {
    child.on('error', (e) => r({ code: 127, out, err: e.message }));
    child.on('exit', () => { grace = setTimeout(() => { child.stdout.destroy(); child.stderr.destroy(); }, 1000); }); // a helper that stays can hold the pipe
    child.on('close', (code) => { clearTimeout(grace); r({ code: code ?? 1, out, err }); });
  });
  if (background) return { done, kill, output: () => `${out}\n${err}` };
  const timer = setTimeout(kill, timeout);
  const stop = () => kill();
  signal?.addEventListener('abort', stop, { once: true });
  return done.finally(() => { clearTimeout(timer); signal?.removeEventListener('abort', stop); });
}

class Failed extends Error {}
const fail = (message) => { throw new Failed(message); };

// The app file or folder. It must be inside the work tree, also after links are followed.
function appPath(tree, app, ios) {
  let real;
  try { real = realpathSync(resolve(tree, app)); } catch { fail(`The build did not make ${app}.`); }
  if (!real.startsWith(realpathSync(tree) + sep)) fail(`${app} leads outside the work tree.`);
  if (statSync(real).isDirectory() !== ios) fail(ios ? `${app} is not a .app folder.` : `${app} is not an .apk file.`);
  return real;
}

const version = (v) => String(v).split('.').map((n) => String(n).padStart(4, '0')).join('.');

// shortcut: all runs share one simulator, so two iOS checks at the same moment disturb each other. Name it per run if that happens.
async function ios(t, check, app, shot) {
  const simctl = (args, how) => t.call('xcrun', ['simctl', ...args], how);
  let all;
  try { all = JSON.parse((await simctl(['list', '-j'])).out); } catch { t.alive(); fail('Xcode is not installed, or its simulator tool does not work.'); }
  let device = Object.values(all.devices ?? {}).flat().find((d) => d.name === DEVICE && d.isAvailable !== false);
  if (!device) {
    // Not a runtime of one special model (its name has the model at the end).
    const runtime = (all.runtimes ?? []).filter((r) => r.isAvailable && /SimRuntime\.iOS-\d+(-\d+)*$/.test(r.identifier)).sort((a, b) => version(b.version).localeCompare(version(a.version)))[0];
    if (!runtime) fail('No iOS simulator is installed: add one in Xcode, Settings, Components.');
    const type = (runtime.supportedDeviceTypes ?? all.devicetypes ?? []).filter((d) => d.productFamily === 'iPhone')[0]; // Xcode lists the newest first
    if (!type) fail('Xcode has no iPhone type for its newest iOS.');
    device = { udid: (await simctl(['create', DEVICE, type.identifier, runtime.identifier])).out.trim(), state: 'Shutdown' };
  }
  const { udid } = device;
  t.device = DEVICE;
  if (device.state !== 'Booted') {
    t.undo(['xcrun', ['simctl', 'shutdown', udid]]);
    await simctl(['boot', udid]);
  }
  await simctl(['bootstatus', udid, '-b']);
  await simctl(['uninstall', udid, check.id], { any: true });
  await simctl(['install', udid, app]);
  t.undo(['xcrun', ['simctl', 'terminate', udid, check.id]]);
  const pid = /:\s*(\d+)\s*$/.exec((await simctl(['launch', udid, check.id])).out.trim())?.[1];
  if (!pid) fail('The app did not start.');
  t.log = ['xcrun', ['simctl', 'spawn', udid, 'log', 'show', '--last', '2m', '--style', 'compact', '--predicate', `processID == ${pid}`]];
  await t.pause(SETTLE);
  const jobs = (await simctl(['spawn', udid, 'launchctl', 'list'])).out.split('\n');
  if (!jobs.some((l) => l.split('\t')[0] === pid && l.includes(`UIKitApplication:${check.id}[`))) fail('The app stopped after it started. It may have crashed.');
  await simctl(['io', udid, 'screenshot', shot]);
}

const portFree = (port) => new Promise((done) => {
  const server = createServer().once('error', () => done(false));
  server.listen(port, '127.0.0.1', () => server.close(() => done(true)));
});

// shortcut: POSIX paths of the SDK. Add ".exe" when Windows matters.
async function android(t, check, app, shot) {
  const sdk = [t.env.ANDROID_HOME, t.env.ANDROID_SDK_ROOT, join(homedir(), 'Library/Android/sdk'), join(homedir(), 'Android/Sdk')]
    .find((d) => d && existsSync(join(d, 'platform-tools/adb')) && existsSync(join(d, 'emulator/emulator')));
  if (!sdk) fail('The Android SDK with an emulator is not installed: install Android Studio.');
  const [adbPath, emulator] = [join(sdk, 'platform-tools/adb'), join(sdk, 'emulator/emulator')];
  const avd = (await t.call(emulator, ['-list-avds'])).out.split('\n').map((l) => l.trim()).find((l) => /^[\w.-]+$/.test(l));
  if (!avd) fail('No Android device: make one in Android Studio.');
  const used = (await t.call(adbPath, ['devices'])).out;
  // From the top of the range: Android Studio starts at the bottom.
  let port = 5680;
  while (port >= 5554 && (used.includes(`emulator-${port}\t`) || !(await portFree(port)) || !(await portFree(port + 1)))) port -= 2;
  if (port < 5554) fail('No free port for an emulator.');
  const serial = `emulator-${port}`;
  const adb = (args, how) => t.call(adbPath, ['-s', serial, ...args], how);
  t.device = `${avd} (${serial})`;
  // -read-only and -no-snapshot-save: nothing is saved in the device of the user.
  const running = t.start(emulator, ['-avd', avd, '-port', String(port), '-read-only', '-no-snapshot-save', '-no-window', '-no-audio', '-no-boot-anim']);
  let ended = false;
  running.done.then(() => { ended = true; });
  const up = () => { if (ended) fail(`The emulator stopped: ${running.output().trim().split('\n').at(-1) ?? ''}`.slice(0, 400)); };
  for (;;) {
    up();
    if ((await adb(['shell', 'getprop', 'sys.boot_completed'], { any: true })).out.trim() === '1') break;
    await t.pause(2000);
  }
  // A cold emulator can say "System UI isn't responding" over the app. It is read-only, so this is not saved.
  await adb(['shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1'], { any: true });
  // It says "booted" up to a minute before its network is up, then can lose that network once and connect again. An app that
  // starts too early shows no data. So: the same network for 7 looks (12 seconds or more). At most about half of the time of the check.
  const network = async () => /Active default network: (\d+)/.exec((await adb(['shell', 'dumpsys', 'connectivity'], { any: true })).out)?.[1];
  let net = await network();
  for (let i = 0, same = 0; same < 6 && i < Math.min(45, check.timeout / 8); i++) {
    await t.pause(2000);
    const now = await network();
    same = now && now === net ? same + 1 : 0;
    net = now;
  }
  // No failure: an app can work offline.
  if (!net) t.device += ', without a network';
  await adb(['uninstall', check.id], { any: true });
  await adb(['install', '-t', app]);
  await adb(['logcat', '-c'], { any: true });
  const pidof = async () => (await adb(['shell', 'pidof', check.id], { any: true })).out.trim();
  let pid = '';
  t.log = [adbPath, ['-s', serial, 'logcat', '-d', '-v', 'brief'], (l) => /^[EF]\/(AndroidRuntime|libc|DEBUG)\b/.test(l) || (pid && new RegExp(`\\(\\s*${pid}\\)`).test(l)) || (l.includes(check.id) && /died|crash|ANR in|Force finishing/i.test(l))];
  const launch = await adb(['shell', 'monkey', '-p', check.id, '-c', 'android.intent.category.LAUNCHER', '1']);
  if (/No activities found|monkey aborted/i.test(launch.out + launch.err)) fail(`The app ${check.id} has no screen that can be started.`);
  pid = (await pidof()).split(/\s+/)[0];
  // The picture must show the app: on a cold emulator its window can take long. A system question (a permission) may stay in front, so no failure.
  const inFront = async () => (await adb(['shell', 'dumpsys', 'window'], { any: true })).out.split('\n').some((l) => l.includes('mCurrentFocus') && l.includes(`${check.id}/`));
  for (let i = 0; i < 15 && !(await inFront()); i++) await t.pause(2000);
  await t.pause(SETTLE);
  up();
  const now = (await pidof()).split(/\s+/);
  if (!now[0] || (pid && !now.includes(pid))) fail('The app stopped after it started. It may have crashed.');
  pid ||= now[0];
  await adb(['shell', 'screencap', '-p', '/sdcard/rolebook.png']);
  await adb(['pull', '/sdcard/rolebook.png', shot]);
}

const logText = (lines) => lines.join('\n').replace(/-----BEGIN[\s\S]*?(-----END[^\n]*|$)/g, '[hidden]').split('\n').filter((l) => l.trim()).slice(-40).map((l) => hide(l).slice(0, 400)).join('\n');
const isPng = (file) => { try { return readFileSync(file).subarray(0, 8).toString('hex') === '89504e470d0a1a0a'; } catch { return false; } };

// check: {phone, app, id, timeout}. shot: where the picture goes. Never throws: a problem is a failed check.
export async function runPhone(check, tree, shot, { exec: program = exec, signal, wait = sleep, env = process.env } = {}) {
  const end = Date.now() + check.timeout * 1000;
  const undo = [];
  let handle;
  const t = {
    env, device: '', log: null,
    alive() {
      if (signal?.aborted) fail('The run was stopped.');
      if (Date.now() >= end) fail('The time limit of the check ran out.');
    },
    async call(cmd, args, { any = false } = {}) {
      t.alive();
      const r = await program(cmd, args, { timeout: end - Date.now(), signal });
      t.alive();
      if (r.code !== 0 && !any) fail(`${cmd.split('/').at(-1)} ${args.slice(0, 3).join(' ')} failed: ${hide((r.err || r.out).trim().split('\n').at(-1) ?? '').slice(0, 300)}`);
      return r;
    },
    async pause(ms) {
      t.alive();
      await wait(Math.min(ms, end - Date.now()), undefined, { signal }).catch(() => {});
      t.alive();
    },
    undo: (step) => undo.push(step),
    start: (cmd, args) => (handle = program(cmd, args, { background: true })),
  };
  let problem = '';
  let log = '';
  try {
    const app = appPath(tree, check.app, check.phone === 'ios');
    await (check.phone === 'ios' ? ios : android)(t, check, app, shot);
    if (!isPng(shot)) fail('The picture was not saved.');
  } catch (err) {
    problem = err instanceof Failed ? err.message : `The phone run failed: ${hide(String(err.message)).slice(0, 300)}`;
  }
  // Also after a problem: the log of the app says why. It has its own short time, and Ctrl+C skips it.
  if (t.log && !signal?.aborted) {
    const [cmd, args, mine = () => true] = t.log;
    const r = await program(cmd, args, { timeout: Math.max(end - Date.now(), 15_000), signal });
    log = logText(r.out.split('\n').filter(mine));
  }
  // Always: stop what this run started, the newest first.
  for (const [cmd, args] of undo.reverse()) await Promise.resolve(program(cmd, args, { timeout: UNDO })).catch(() => {});
  if (handle) {
    handle.kill('SIGTERM');
    const hard = setTimeout(() => handle.kill('SIGKILL'), 15_000);
    await handle.done;
    clearTimeout(hard);
  }
  const head = problem || `Installed and started on ${t.device}. It still ran after ${SETTLE / 1000} seconds.`;
  return { ok: !problem, device: t.device, tail: [head, log].filter(Boolean).join('\n').slice(0, 4000) };
}
