// Keeps the VS Code debug session alive and shows the app's logs (console.log of the web code included).
// Stopping the session ends this process; the launch config then closes the emulator.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? join(homedir(), 'AppData', 'Local', 'Android', 'Sdk');
const adb = [join(sdk, 'platform-tools', 'adb.exe'), join(sdk, 'platform-tools', 'adb')].find(existsSync);
if (adb === undefined) {
  console.error(`adb not found in ${sdk}. Install the Android SDK platform-tools or set ANDROID_HOME.`);
  process.exit(1);
}

console.log('Holgura logs (Capacitor, web console and crashes). Stop the debug session to close the emulator.');
const logcat = spawn(adb, ['logcat', '-v', 'time', '-s', 'Capacitor:V', 'Capacitor/Console:V', 'chromium:I', 'AndroidRuntime:E'], {
  stdio: 'inherit',
});
logcat.on('exit', (code) => process.exit(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => logcat.kill());
}
