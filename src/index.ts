// 多云存储插件主入口
export { createViteCloudPlugin as default, createViteCloudPlugin } from './plugin'

// 向后兼容的别名
export { createViteCloudPlugin as createViteOSSPlugin } from './plugin'

// 导出类型定义
export type { 
  PluginOptions, 
  AssetInfo, 
  UploadResult,
  CloudStorageConfig 
} from './types'

// 导出云存储配置类型
export type {
  OSSConfig,
  COSConfig, 
  S3Config,
  OBSConfig,
  AllCloudConfig
} from './providers'

// 导出核心接口
export type { CloudStorageProvider } from './cloud-storage'
export { CloudStorageFactory } from './cloud-storage'

// 便捷导出函数
import { createViteCloudPlugin } from './plugin'
export const viteCloudUpload = createViteCloudPlugin
export const viteOSSUpload = createViteCloudPlugin // 向后兼容