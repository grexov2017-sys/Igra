import { readFile, writeFile } from 'node:fs/promises';
const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let manifest = await readFile(manifestPath, 'utf8');
const activity = /<activity\b([^>]*android:name="[^"]*MainActivity"[^>]*)>/;
if (!activity.test(manifest)) throw new Error('Capacitor MainActivity declaration was not found in AndroidManifest.xml');
manifest = manifest.replace(activity, (_match, attributes) => {
  const clean = attributes.replace(/\sandroid:screenOrientation="[^"]*"/g, '');
  return `<activity${clean} android:screenOrientation="landscape">`;
});
await writeFile(manifestPath, manifest);
