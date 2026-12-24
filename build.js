// Bundles the game into one self-contained file, dist/index.html.
// With --serve it also rebuilds and serves it on every request.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import * as esbuild from 'esbuild';

const PORT = Number(process.env.PORT ?? 5173);

const bundleOptions = {
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'none',
  format: 'iife',
  target: 'es2022',
  loader: { '.glsl': 'text', '.woff2': 'dataurl' },
};

async function build() {
  const { outputFiles } = await esbuild.build({
    ...bundleOptions,
    entryPoints: ['src/main.js'],
    outdir: 'dist',
  });
  const findOutput = (extension) => outputFiles.find((file) => file.path.endsWith(extension)).text;
  const script = findOutput('.js').replaceAll('</script', '<\\/script');
  const page = (await readFile('src/index.html', 'utf8'))
    .replace('<!-- styles -->', () => `<style>${findOutput('.css')}</style>`)
    .replace('<!-- script -->', () => `<script>${script}</script>`);
  await mkdir('dist', { recursive: true });
  await writeFile('dist/index.html', page);
  return page;
}

const page = await build();
console.log(`Built dist/index.html (${Math.round(page.length / 1024)} KB)`);

if (process.argv.includes('--serve')) {
  const server = createServer(async (request, response) => {
    try {
      response.setHeader('content-type', 'text/html');
      response.end(await build());
    } catch (error) {
      response.statusCode = 500;
      response.end(error.message);
    }
  });
  server.listen(PORT, '127.0.0.1', () => console.log(`Serving http://localhost:${PORT}`));
}
