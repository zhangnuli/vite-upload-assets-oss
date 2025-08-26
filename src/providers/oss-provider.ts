/**
 * 阿里云OSS存储提供商
 * Alibaba Cloud OSS Storage Provider
 */

import OSS from 'ali-oss'
import PQueue from 'p-queue'
import * as fs from 'fs'
import { CloudStorageProvider, type AssetInfo, type UploadResult, type CloudStorageConfig } from '../cloud-storage'

export interface OSSConfig extends CloudStorageConfig {
  provider: 'oss'
  oss: {
    accessKeyId: string
    accessKeySecret: string
    bucket: string
    region: string
    endpoint?: string
    secure?: boolean
    timeout?: number
  }
  maxConcurrency?: number
  cache?: boolean
  cacheFile?: string
  verbose?: boolean
}

interface CacheEntry {
  hash: string
  url: string
  size: number
  uploadTime: number
}

export class OSSProvider extends CloudStorageProvider {
  private client: OSS | null = null
  private queue: PQueue
  private cache = new Map<string, CacheEntry>()
  protected config: OSSConfig

  constructor(config: OSSConfig) {
    super(config)
    this.config = config
    this.queue = new PQueue({ 
      concurrency: config.maxConcurrency || 3 
    })
    
    if (config.cache !== false) {
      this.loadCache()
    }
  }

  async initialize(): Promise<void> {
    const { oss } = this.config
    
    this.client = new OSS({
      accessKeyId: oss.accessKeyId,
      accessKeySecret: oss.accessKeySecret,
      bucket: oss.bucket,
      region: oss.region,
      endpoint: oss.endpoint,
      secure: oss.secure !== false,
      timeout: oss.timeout || 60000
    })

    // 验证连接
    try {
      await this.client.getBucketInfo(oss.bucket)
      if (this.config.verbose) {
        console.log(`✓ Connected to OSS bucket: ${oss.bucket}`)
      }
    } catch (error) {
      throw new Error(`Failed to connect to OSS: ${error}`)
    }
  }

  async uploadFile(asset: AssetInfo, content: Buffer): Promise<UploadResult> {
    if (!this.client) {
      throw new Error('OSS client not initialized')
    }

    const targetPath = this.generateTargetPath(asset)
    
    // 检查缓存
    const cacheEntry = this.cache.get(asset.filePath)
    if (cacheEntry && cacheEntry.hash === asset.fileHash) {
      if (this.config.verbose) {
        console.log(`✓ Cached ${asset.fileName} ${this.formatSize(asset.fileSize)}`)
      }
      
      const result: UploadResult = {
        success: true,
        filePath: asset.filePath,
        url: cacheEntry.url,
        size: asset.fileSize
      }
      
      this.uploadResults.set(asset.filePath, result)
      return result
    }

    try {
      // 上传文件
      const uploadResult = await this.client.put(targetPath, content, {
        headers: {
          'Content-Type': asset.mimeType
        }
      })

      const url = this.getFileUrl(targetPath)
      
      if (this.config.verbose) {
        console.log(`✓ Uploaded ${asset.fileName} ${this.formatSize(asset.fileSize)}`)
      }

      // 更新缓存
      if (this.config.cache !== false) {
        this.cache.set(asset.filePath, {
          hash: asset.fileHash,
          url,
          size: asset.fileSize,
          uploadTime: Date.now()
        })
        this.saveCache()
      }

      const result: UploadResult = {
        success: true,
        filePath: asset.filePath,
        url,
        size: asset.fileSize
      }

      this.uploadResults.set(asset.filePath, result)
      return result

    } catch (error) {
      const result: UploadResult = {
        success: false,
        filePath: asset.filePath,
        url: '',
        size: 0,
        error: error as Error
      }

      this.uploadResults.set(asset.filePath, result)
      return result
    }
  }

  async uploadAssets(assets: { asset: AssetInfo; content: Buffer }[]): Promise<void> {
    if (assets.length === 0) return

    if (this.config.verbose) {
      console.log(`📦 Starting upload ${assets.length} assets`)
    }

    const uploadPromises = assets.map(({ asset, content }) =>
      this.queue.add(() => this.uploadFile(asset, content)) as Promise<UploadResult>
    )

    const results = await Promise.all(uploadPromises)
    
    // 统计结果
    const uploaded = results.filter(r => r.success && !this.cache.has(r.filePath)).length
    const cached = results.filter(r => r.success && this.cache.has(r.filePath)).length
    const failed = results.filter(r => !r.success).length
    const totalSize = results.reduce((sum, r) => sum + r.size, 0)

    if (this.config.verbose) {
      console.log(`\n📊 Upload Summary:`)
      console.log(`   Total: ${assets.length} files (${this.formatSize(totalSize)})`)
      if (uploaded > 0) console.log(`   Uploaded: ${uploaded} files`)
      if (cached > 0) console.log(`   Cached: ${cached} files`)
      if (failed > 0) console.log(`   Failed: ${failed} files`)
    }

    if (failed > 0) {
      const failedResults = results.filter(r => !r.success)
      const errorMessages = failedResults.map(r => r.error?.message).join(', ')
      throw new Error(`Failed to upload ${failed} files: ${errorMessages}`)
    }
  }

  async fileExists(filePath: string): Promise<boolean> {
    if (!this.client) return false
    
    try {
      await this.client.head(filePath)
      return true
    } catch {
      return false
    }
  }

  async deleteFile(filePath: string): Promise<boolean> {
    if (!this.client) return false

    try {
      await this.client.delete(filePath)
      return true
    } catch {
      return false
    }
  }

  cleanup(): void {
    if (this.config.cache !== false) {
      this.saveCache()
    }
  }

  private loadCache(): void {
    const cacheFile = this.config.cacheFile || '.oss-cache.json'
    
    try {
      if (fs.existsSync(cacheFile)) {
        const data = fs.readFileSync(cacheFile, 'utf8')
        const cacheData = JSON.parse(data)
        this.cache = new Map(Object.entries(cacheData))
      }
    } catch (error) {
      if (this.config.verbose) {
        console.warn(`Warning: Failed to load cache file: ${error}`)
      }
    }
  }

  private saveCache(): void {
    const cacheFile = this.config.cacheFile || '.oss-cache.json'
    
    try {
      const cacheData = Object.fromEntries(this.cache)
      fs.writeFileSync(cacheFile, JSON.stringify(cacheData, null, 2))
    } catch (error) {
      if (this.config.verbose) {
        console.warn(`Warning: Failed to save cache file: ${error}`)
      }
    }
  }

  private formatSize(bytes: number): string {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`
  }
}