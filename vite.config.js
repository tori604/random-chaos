import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// GitHub Pages では https://tori604.github.io/random-chaos/ に置かれる
const base = '/random-chaos/';

// npm run build で dist/index.html 1ファイルにまとめる（ダブルクリックでも遊べる）
export default defineConfig({
  base,
  // このプラグインは base を './' に上書きするので、同じ値を指定し直す
  plugins: [viteSingleFile({ overrideConfig: { base } })],
});
