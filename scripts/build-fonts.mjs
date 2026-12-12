import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

const source = new URL('../node_modules/lxgw-wenkai-webfont/', import.meta.url);
const target = new URL('../public/fonts/wenkai/', import.meta.url);
const files = new URL('files/', target);
await mkdir(files, { recursive: true });

const shards = await readdir(new URL('files/', source));
await Promise.all([
  ...shards.filter(name => /^lxgwwenkai-(regular|bold)-subset-\d+\.woff2$/.test(name))
    .map(name => copyFile(new URL('files/' + name, source), new URL(name, files))),
  ...['lxgwwenkai-regular.css', 'lxgwwenkai-bold.css', 'LICENSE'].map(name =>
    copyFile(new URL(name, source), new URL(name, target))),
]);

const copyright = [
  'Copyright 2021-2023 LXGW (https://github.com/lxgw/LxgwWenKai)',
  'Copyright 2020 The Klee Project Authors (https://github.com/fontworks-fonts/Klee)',
].join('\n');
const license = await readFile(new URL('OFL.txt', source), 'utf8');
await writeFile(new URL('OFL.txt', target), copyright + '\n\n' + license);
