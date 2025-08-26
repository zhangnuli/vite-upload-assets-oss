import { defineConfig } from 'vite'
import { createViteCloudPlugin } from 'vite-upload-assets-oss'

export default defineConfig({
  plugins: [
    createViteCloudPlugin({
      provider: 'oss',
      publicPath: process.env.OSS_PUBLIC_PATH || 'https://your-cdn-domain.com',
      prefix: 'assets/[name].[hash:8].[ext]',
      maxConcurrency: 3,
      oss: {
        accessKeyId: process.env.OSS_ACCESS_KEY_ID!,
        accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET!,
        bucket: process.env.OSS_BUCKET!,
        region: process.env.OSS_REGION || 'oss-cn-beijing',
        endpoint: process.env.OSS_ENDPOINT || 'https://oss-cn-beijing.aliyuncs.com'
      },
      cache: true,
      verbose: true
    })
  ]
})
