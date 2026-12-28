import credits from '/asset-credits.txt?raw';
import phaser from '../../node_modules/phaser/LICENSE.md?raw';
import core from '../../node_modules/@capacitor/core/LICENSE?raw';
import android from '../../node_modules/@capacitor/android/LICENSE?raw';
import app from '../../node_modules/@capacitor/app/LICENSE?raw';
import device from '../../node_modules/@capacitor/device/LICENSE?raw';
import filesystem from '../../node_modules/@capacitor/filesystem/LICENSE?raw';
import preferences from '../../node_modules/@capacitor/preferences/LICENSE?raw';
import share from '../../node_modules/@capacitor/share/LICENSE?raw';
import { escapeHtml } from './html';
import libraries from './notices/android.json';
import apache from './notices/Apache-2.0.txt?raw';
import cordova from './notices/Cordova-NOTICE.txt?raw';
import chromium from './notices/Chromium-BSD.txt?raw';
import fileUtils from './notices/FileUtils-MIT.txt?raw';
import ionic from './notices/Ionic-MIT.txt?raw';

function notice(title: string, text: string) {
 return `<details><summary>${escapeHtml(title)}</summary><pre>${escapeHtml(text.trim())}</pre></details>`;
}

function androidNotices() {
 const list = [
  'Apache License 2.0', ...libraries.apache, '', 'MIT', ...libraries.mit,
  '', 'Capacitor Android · WebViewLocalServer.java', 'Copyright 2015 Google Inc. All rights reserved.',
  'Capacitor Android · UriMatcher.java', 'Copyright (C) 2006 The Android Open Source Project',
  'Apache License 2.0',
 ];
 return `<section class="android-notices"><h3>Android 앱 고지</h3>
  ${notice(`Android 라이브러리 · ${libraries.apache.length + libraries.mit.length}개`, list.join('\n'))}
  ${notice('Apache License 2.0', apache)}
  ${notice('Apache Cordova · NOTICE', cordova)}
  ${notice('Chromium · BSD', chromium)}
  ${notice('FileUtils · MIT', fileUtils)}
  ${notice('Ionic · ionfilesystem-android · MIT', ionic)}
 </section>`;
}

// Keep the source URLs readable offline without navigating away from the game.
export function renderCredits() {
 const assets = credits.split(/^## /m).slice(1).map(section => {
  const [title, ...lines] = section.trim().split(/\r?\n/);
  return `<section><h3>${escapeHtml(title)}</h3>${lines.map(line =>
   `<p class="${line.startsWith('https://') ? 'credit-url' : ''}">${escapeHtml(line)}</p>`).join('')}</section>`;
 });
 const packages = { core, android, app, device, filesystem, preferences, share };
 const licenses = new Map<string, string[]>([[phaser.trim(), ['Phaser']]]);
 for (const [name, text] of Object.entries(packages)) {
  const notice = text.trim();
  licenses.set(notice, [...(licenses.get(notice) ?? []), '@capacitor/' + name]);
 }
 const notices = [...licenses].map(([text, names]) => notice(names.join(' · '), text));
 return `<div class="credits-list">${assets.join('')}<section><h3>오픈소스 · MIT</h3>${notices.join('')}</section>${androidNotices()}</div>`;
}
