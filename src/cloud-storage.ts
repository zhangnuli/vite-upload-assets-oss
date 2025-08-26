/**
 * 云存储抽象接口
 * Cloud Storage Abstract Interface
 */

export interface AssetInfo {
  filePath: string
  fileName: string
  fileSize: number
  fileHash: string
  mimeType: string
}

export interface UploadResult {
  success: boolean
  filePath: string
  url: string
  size: number
  error?: Error
}

export interface CloudStorageConfig {
  provider: 'oss' | 'cos' | 's3' | 'obs'
  publicPath: string
  prefix?: string
  [key: string]: any
}

/**
 * 云存储抽象基类
 */
export abstract class CloudStorageProvider {
  protected config: CloudStorageConfig
  protected uploadResults = new Map<string, UploadResult>()

  constructor(config: CloudStorageConfig) {
    this.config = config
  }

  /**
   * 初始化客户端连接
   */
  abstract initialize(): Promise<void>

  /**
   * 上传单个文件
   */
  abstract uploadFile(asset: AssetInfo, content: Buffer): Promise<UploadResult>

  /**
   * 批量上传文件
   */
  abstract uploadAssets(assets: { asset: AssetInfo; content: Buffer }[]): Promise<void>

  /**
   * 检查文件是否存在
   */
  abstract fileExists(filePath: string): Promise<boolean>

  /**
   * 删除文件
   */
  abstract deleteFile(filePath: string): Promise<boolean>

  /**
   * 生成文件完整URL
   */
  getFileUrl(filePath: string): string {
    const publicPath = this.config.publicPath
    const normalizedPath = filePath.startsWith('/') ? filePath.slice(1) : filePath
    return publicPath.endsWith('/') 
      ? `${publicPath}${normalizedPath}`
      : `${publicPath}/${normalizedPath}`
  }

  /**
   * 获取上传结果
   */
  getUploadResult(filePath: string): UploadResult | undefined {
    return this.uploadResults.get(filePath)
  }

  /**
   * 获取所有上传结果
   */
  getAllUploadResults(): Map<string, UploadResult> {
    return this.uploadResults
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    // 基础实现，子类可以重写
  }

  /**
   * 生成目标文件路径
   */
  protected generateTargetPath(asset: AssetInfo): string {
    if (!this.config.prefix) {
      return asset.fileName
    }

    const { fileName, fileHash } = asset
    const ext = fileName.split('.').pop() || ''
    const name = fileName.replace(`.${ext}`, '')

    return this.config.prefix
      .replace(/\[name\]/g, name)
      .replace(/\[ext\]/g, ext)
      .replace(/\[hash\]/g, fileHash)
      .replace(/\[hash:(\d+)\]/g, (_, length) => fileHash.substring(0, parseInt(length)))
  }
}

/**
 * 云存储工厂类
 */
export class CloudStorageFactory {
  static providers = new Map<string, typeof CloudStorageProvider>()

  /**
   * 注册存储提供商
   */
  static registerProvider(name: string, provider: typeof CloudStorageProvider): void {
    this.providers.set(name, provider)
  }

  /**
   * 创建存储提供商实例
   */
  static createProvider(config: CloudStorageConfig): CloudStorageProvider {
    const ProviderClass = this.providers.get(config.provider)
    if (!ProviderClass) {
      throw new Error(`Unsupported cloud storage provider: ${config.provider}`)
    }
    return new (ProviderClass as any)(config)
  }

  /**
   * 获取支持的提供商列表
   */
  static getSupportedProviders(): string[] {
    return Array.from(this.providers.keys())
  }
}

/**
 * 工具函数
 */
export function isCloudStorageConfig(config: any): config is CloudStorageConfig {
  return (
    typeof config === 'object' &&
    config !== null &&
    typeof config.provider === 'string' &&
    typeof config.publicPath === 'string'
  )
}

export function validateCloudStorageConfig(config: CloudStorageConfig): string[] {
  const errors: string[] = []

  if (!config.provider) {
    errors.push('Provider is required')
  }

  if (!config.publicPath) {
    errors.push('PublicPath is required')
  }

  const supportedProviders = CloudStorageFactory.getSupportedProviders()
  if (config.provider && !supportedProviders.includes(config.provider)) {
    errors.push(`Unsupported provider: ${config.provider}. Supported: ${supportedProviders.join(', ')}`)
  }

  return errors
}