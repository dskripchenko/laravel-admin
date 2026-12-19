import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'

const webStorageFlag = Number(process.versions.node.split('.')[0]) >= 25 ? '--no-experimental-webstorage' : undefined

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'resources/ts'),
    },
  },
  test: {
    // Node 25+ defines its own global localStorage, which is undefined without
    // --localstorage-file and hides the jsdom one. Node 20 rejects the flag.
    ...(webStorageFlag && {
      poolOptions: {
        forks: { execArgv: [webStorageFlag] },
        threads: { execArgv: [webStorageFlag] },
      },
    }),
    environment: 'jsdom',
    include: ['resources/ts/**/*.test.ts'],
    globals: true,
  },
})
