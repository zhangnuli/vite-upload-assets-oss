/**
 * 云存储配置基础类型
 * Cloud Storage Configuration Base Types
 */

export interface CloudStorageConfig {
  /** 包含的文件扩展名 */
  include: string[]
  
  /** 排除的文件扩展名 */
  exclude?: string[]
  
  /** 最小文件大小（字节），小于此大小的文件不上传 */
  minSize?: number
  
  /** 最大并发上传数 */
  maxConcurrency?: number
  
  /** 文件路径前缀模板 */
  prefix?: string
  
  /** CDN公网访问域名 */
  publicPath: string
  
  /** 是否启用本地缓存 */
  cache?: boolean
  
  /** 缓存文件路径 */
  cacheFile?: string
  
  /** 开发模式下是否跳过上传 */
  dev?: boolean
  
  /** 是否显示详细日志 */
  verbose?: boolean
}

/**
 * 插件配置类型（由各个提供商配置组成联合类型）
 * Plugin Options Type (Union type of all provider configs)
 */
export type PluginOptions = 
  | import('./providers').OSSConfig
  | import('./providers').COSConfig
  | import('./providers').S3Config
  | import('./providers').OBSConfig

/**
 * 资源信息
 * Asset Information
 */
export interface AssetInfo {
  filePath: string
  fileName: string
  fileSize: number
  fileHash: string
  mimeType: string
}

/**
 * 上传结果
 * Upload Result
 */
export interface UploadResult {
  success: boolean
  filePath: string
  url: string
  size: number
  error?: Error
}

/**
 * 缓存条目
 * Cache Entry
 */
export interface CacheEntry {
  hash: string
  url: string
  timestamp: number
  size: number
}

// 向后兼容的类型别名
export type ViteOSSOptions = import('./providers').OSSConfig
export interface OSSConfig {
  accessKeyId: string
  accessKeySecret: string
  bucket: string
  region: string
  endpoint?: string
}