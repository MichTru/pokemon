import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const assets = {
  'icons.svg': 'lucide-static/sprite.svg',
  'auth.js': '@supabase/supabase-js/dist/umd/supabase.js',
};
for (const font of ['inter/files/inter-latin-500-normal.woff2','barlow-condensed/files/barlow-condensed-latin-800-italic.woff2']) {
  assets['fonts/' + font] = '@fontsource/' + font;
}
for (const [file, source] of Object.entries(assets)) {
  mkdirSync(dirname('public/' + file), {recursive:true});
  copyFileSync('node_modules/' + source, 'public/' + file);
}
import { readFileSync, writeFileSync } from 'node:fs';
const ui = readFileSync('public/app.js', 'utf8');
const sprite = readFileSync('public/icons.svg', 'utf8');
writeFileSync('public/icons.svg', sprite.replace(/<symbol id="([^"]+)"[\s\S]*?<\/symbol>/g,
  (symbol, id) => ui.includes('"'+id+'"') || ui.includes("'"+id+"'") ? symbol : '').replace(/\n\s*\n/g,'\n'));
