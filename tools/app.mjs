// Packs the finished build as a Windows program with Electron, and zips it. Run by `npm run app`.
import { execFileSync } from 'node:child_process'
import { closeSync, openSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { packager } from '@electron/packager'
import { packs } from './packs.mjs'
if (!existsSync('dist/index.html')) throw new Error('Run `npm run build` first.')
// Windows will not replace a program that is running, so while the last build is open the new one goes beside it.
// A running program cannot be written to, which is asked before anything is deleted: deleting first took away the files it did not hold open.
let out = resolve('release'); try { const exe = join(out, 'Moreton Bay-win32-x64', 'Moreton Bay.exe'); if (existsSync(exe)) closeSync(openSync(exe, 'r+')) } catch { out = join(out, 'new'); console.log('The last build is open, so this one goes into release/new.') }
const from = join(out, 'source'), zip = join(out, 'moreton-bay-windows.zip'), own = JSON.parse(readFileSync('package.json', 'utf8'))
for (const old of [from, zip, join(out, 'Moreton Bay-win32-x64')]) rmSync(old, { recursive: true, force: true }); mkdirSync(from, { recursive: true })
cpSync('dist', join(from, 'bay'), { recursive: true }); for (const f of ['main.cjs', 'update.cjs']) copyFileSync(`electron/${f}`, join(from, f))
const made = packs('dist', own.version, +/const SHELL = (\d+)/.exec(readFileSync('electron/main.cjs', 'utf8'))[1]); writeFileSync(join(from, 'bay.json'), JSON.stringify(made.list))
writeFileSync(join(from, 'package.json'), JSON.stringify({ name: own.name, productName: 'Moreton Bay', version: own.version, main: 'main.cjs' }))
const [folder] = await packager({ dir: from, out, name: 'Moreton Bay', platform: 'win32', arch: 'x64', asar: true, prune: false, overwrite: true, quiet: true, electronVersion: JSON.parse(readFileSync('node_modules/electron/package.json', 'utf8')).version, win32metadata: { CompanyName: 'Moreton Bay', FileDescription: 'Moreton Bay', ProductName: 'Moreton Bay' } })
for (const f of readdirSync(join(folder, 'locales'))) if (f !== 'en-US.pak') rmSync(join(folder, 'locales', f))
copyFileSync('node_modules/three/LICENSE', join(folder, 'three.js licence.txt')); copyFileSync('DATA.md', join(folder, 'Data sources and licences.md'))
writeFileSync(join(folder, 'Read me first.txt'), ['MORETON BAY', '', 'Double-click "Moreton Bay.exe". Keep it in this folder with the other files.', 'F11 or Alt+Enter fills the screen. F2 opens the development switches. H hides the menus.', '', 'NOT FOR NAVIGATION. Depths, marks and berths are simplified, and some are estimated.', '', 'Windows may say it does not know the publisher, because the program is not signed.', 'If you trust where you got it: More info, then Run anyway.', ''].join('\r\n'))
execFileSync(join(process.env.SystemRoot ?? 'C:/Windows', 'System32/tar.exe'), ['-a', '-c', '-f', zip, ...readdirSync(folder)], { cwd: folder, stdio: 'inherit' })
rmSync(from, { recursive: true, force: true }); console.log(`${folder}\n${zip}  ${(statSync(zip).size / 1e6).toFixed(1)} MB`)
// Everything a release on GitHub needs: the whole program for newcomers, and the list and packs that let a program already installed fetch only what changed.
const send = join(out, 'upload'); rmSync(send, { recursive: true, force: true }); mkdirSync(send); renameSync(zip, join(send, 'moreton-bay-windows.zip')); writeFileSync(join(send, 'update.json'), JSON.stringify(made.list)); for (const [k, b] of Object.entries(made.packs)) writeFileSync(join(send, k), b)
console.log(`${send}: version ${own.version}\n${readdirSync(send).map(f => `  ${f}  ${(statSync(join(send, f)).size / 1e6).toFixed(2)} MB`).join('\n')}`)
