import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { createViteOSSPlugin } from '../src/index'

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    vue(),
    createViteOSSPlugin({
      oss: {
        accessKeyId: process.env.VITE_OSS_ACCESS_KEY_ID,
        accessKeySecret: process.env.VITE_OSS_ACCESS_KEY_SECRET,
        bucket: process.env.VITE_OSS_BUCKET,
        region: process.env.VITE_OSS_REGION
      },
      include: ['png', 'jpg', 'jpeg', 'gif', 'svg', 'mp4', 'webm', 'wav', 'mp3'],
      exclude: ['ico'], // 排除favicon等小图标
      prefix: 'test123/[hash:8].[ext]',
      publicPath: process.env.VITE_CDN_URL,
      minSize: 1024, // 只上传大于1KB的文件
      maxConcurrency: 3,
      dev: false, // 开发模式下不上传
      verbose: true, // 显示详细日志
      cache: true,
      cacheFile: '.oss-cache.json'
    })
  ],
  
  // 资源处理配置
  build: {
    assetsInlineLimit: 0, // 禁用内联，确保所有资源都通过插件处理
    rollupOptions: {
      output: {
        assetFileNames: 'local-assets/[name].[hash].[ext]'
      }
    }
  }
})