/**
 * 腾讯云COS存储提供商
 * Tencent Cloud COS Storage Provider
 */

import PQueue from 'p-queue'
import * as fs from 'fs'
import { CloudStorageProvider, type AssetInfo, type UploadResult, type CloudStorageConfig } from '../cloud-storage'

export interface COSConfig extends CloudStorageConfig {
  provider: 'cos'
  cos: {
    secretId: string
    secretKey: string
    bucket: string
    region: string
    appId?: string
    domain?: string
    protocol?: 'http' | 'https'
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

export class COSProvider extends CloudStorageProvider {
  private client: any = null
  private queue: PQueue
  private cache = new Map<string, CacheEntry>()
  protected config: COSConfig

  constructor(config: COSConfig) {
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
    try {
      // 动态导入腾讯云COS SDK
      const COS = await import('cos-nodejs-sdk-v5')
      const COSClass = COS.default || COS
      
      const { cos } = this.config
      
      this.client = new COSClass({
        SecretId: cos.secretId,
        SecretKey: cos.secretKey,
        Protocol: cos.protocol || 'https',
        Domain: cos.domain,
        Timeout: cos.timeout || 60000
      })

      // 验证连接
      try {
        await new Promise((resolve, reject) => {
          this.client.getBucket({
            Bucket: cos.bucket,
            Region: cos.region
          }, (err: any, data: any) => {
            if (err) reject(err)
            else resolve(data)
          })
        })
        
        if (this.config.verbose) {
          console.log(`✓ Connected to COS bucket: ${cos.bucket}`)
        }
      } catch (error) {
        throw new Error(`Failed to connect to COS: ${error}`)
      }
    } catch (error) {
      throw new Error(`Failed to initialize COS SDK. Please install: npm install cos-nodejs-sdk-v5`)
    }
  }

  async uploadFile(asset: AssetInfo, content: Buffer): Promise<UploadResult> {
    if (!this.client) {
      throw new Error('COS client not initialized')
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
      const uploadResult = await new Promise((resolve, reject) => {
        this.client.putObject({
          Bucket: this.config.cos.bucket,
          Region: this.config.cos.region,
          Key: targetPath,
          Body: content,
          ContentType: asset.mimeType
        }, (err: any, data: any) => {
          if (err) reject(err)
          else resolve(data)
        })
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
      console.log(`📦 Starting upload ${assets.length} assets to COS`)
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
      console.log(`\n📊 COS Upload Summary:`)
      console.log(`   Total: ${assets.length} files (${this.formatSize(totalSize)})`)
      if (uploaded > 0) console.log(`   Uploaded: ${uploaded} files`)
      if (cached > 0) console.log(`   Cached: ${cached} files`)
      if (failed > 0) console.log(`   Failed: ${failed} files`)
    }

    if (failed > 0) {
      const failedResults = results.filter(r => !r.success)
      const errorMessages = failedResults.map(r => r.error?.message).join(', ')
      throw new Error(`Failed to upload ${failed} files to COS: ${errorMessages}`)
    }
  }

  async fileExists(filePath: string): Promise<boolean> {
    if (!this.client) return false
    
    try {
      await new Promise((resolve, reject) => {
        this.client.headObject({
          Bucket: this.config.cos.bucket,
          Region: this.config.cos.region,
          Key: filePath
        }, (err: any, data: any) => {
          if (err) reject(err)
          else resolve(data)
        })
      })
      return true
    } catch {
      return false
    }
  }

  async deleteFile(filePath: string): Promise<boolean> {
    if (!this.client) return false

    try {
      await new Promise((resolve, reject) => {
        this.client.deleteObject({
          Bucket: this.config.cos.bucket,
          Region: this.config.cos.region,
          Key: filePath
        }, (err: any, data: any) => {
          if (err) reject(err)
          else resolve(data)
        })
      })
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
    const cacheFile = this.config.cacheFile || '.cos-cache.json'
    
    try {
      if (fs.existsSync(cacheFile)) {
        const data = fs.readFileSync(cacheFile, 'utf8')
        const cacheData = JSON.parse(data)
        this.cache = new Map(Object.entries(cacheData))
      }
    } catch (error) {
      if (this.config.verbose) {
        console.warn(`Warning: Failed to load COS cache file: ${error}`)
      }
    }
  }

  private saveCache(): void {
    const cacheFile = this.config.cacheFile || '.cos-cache.json'
    
    try {
      const cacheData = Object.fromEntries(this.cache)
      fs.writeFileSync(cacheFile, JSON.stringify(cacheData, null, 2))
    } catch (error) {
      if (this.config.verbose) {
        console.warn(`Warning: Failed to save COS cache file: ${error}`)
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