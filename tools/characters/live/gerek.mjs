// node gerek.mjs KEEPDIR: writes the list of all parts the cast needs, for yalin.py
import { CAST, needs } from './kadro.mjs';
if (process.argv[2]) { const fs = await import('node:fs'); const all = [...new Set(CAST.flatMap(needs))].sort(); fs.mkdirSync(process.argv[2], { recursive: true }); fs.writeFileSync(`${process.argv[2]}/gerek.json`, JSON.stringify(all)); console.log(all.length, 'parca,', CAST.length, 'kisi', all.filter((x) => x.startsWith('ten')).length, 'ten', all.filter((x) => x.startsWith('aks')).join(' ')); }
