import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

/** Also writes index.html to /main, so static hosts can serve that page without a rewrite rule. */
function mainPage(): Plugin {
    let outDir = '';
    return {
        name: 'main-page',
        apply: 'build',
        configResolved(config) {
            outDir = path.resolve(config.root, config.build.outDir);
        },
        async closeBundle() {
            await mkdir(path.join(outDir, 'main'), { recursive: true });
            await copyFile(
                path.join(outDir, 'index.html'),
                path.join(outDir, 'main/index.html'),
            );
        },
    };
}

// https://vite.dev/config/
export default defineConfig({
    plugins: [preact(), tailwindcss(), mainPage()],
});
