/**
 * AWS S3存储提供商
 * AWS S3 Storage Provider
 */

import PQueue from 'p-queue'
import * as fs from 'fs'
import { CloudStorageProvider, type AssetInfo, type UploadResult, type CloudStorageConfig } from '../cloud-storage'

export interface S3Config extends CloudStorageConfig {
  provider: 's3'
  s3: {
    accessKeyId: string
    secretAccessKey: string
    bucket: string
    region: string
    endpoint?: string
    s3ForcePathStyle?: boolean
    signatureVersion?: string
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

export class S3Provider extends CloudStorageProvider {
  private client: any = null
  private queue: PQueue
  private cache = new Map<string, CacheEntry>()
  protected config: S3Config

  constructor(config: S3Config) {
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
      // 动态导入AWS SDK
      const AWS = await import('aws-sdk')
      
      const { s3 } = this.config
      
      // 配置AWS
      AWS.config.update({
        accessKeyId: s3.accessKeyId,
        secretAccessKey: s3.secretAccessKey,
        region: s3.region,
        signatureVersion: s3.signatureVersion || 'v4'
      })

      this.client = new AWS.S3({
        endpoint: s3.endpoint,
        s3ForcePathStyle: s3.s3ForcePathStyle || false,
        httpOptions: {
          timeout: s3.timeout || 60000
        }
      })

      // 验证连接
      try {
        await this.client.headBucket({
          Bucket: s3.bucket
        }).promise()
        
        if (this.config.verbose) {
          console.log(`✓ Connected to S3 bucket: ${s3.bucket}`)
        }
      } catch (error) {
        throw new Error(`Failed to connect to S3: ${error}`)
      }
    } catch (error) {
      throw new Error(`Failed to initialize AWS SDK. Please install: npm install aws-sdk`)
    }
  }

  async uploadFile(asset: AssetInfo, content: Buffer): Promise<UploadResult> {
    if (!this.client) {
      throw new Error('S3 client not initialized')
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
      const uploadResult = await this.client.upload({
        Bucket: this.config.s3.bucket,
        Key: targetPath,
        Body: content,
        ContentType: asset.mimeType,
        ACL: 'public-read' // 可以通过配置来控制
      }).promise()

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
      console.log(`📦 Starting upload ${assets.length} assets to S3`)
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
      console.log(`\n📊 S3 Upload Summary:`)
      console.log(`   Total: ${assets.length} files (${this.formatSize(totalSize)})`)
      if (uploaded > 0) console.log(`   Uploaded: ${uploaded} files`)
      if (cached > 0) console.log(`   Cached: ${cached} files`)
      if (failed > 0) console.log(`   Failed: ${failed} files`)
    }

    if (failed > 0) {
      const failedResults = results.filter(r => !r.success)
      const errorMessages = failedResults.map(r => r.error?.message).join(', ')
      throw new Error(`Failed to upload ${failed} files to S3: ${errorMessages}`)
    }
  }

  async fileExists(filePath: string): Promise<boolean> {
    if (!this.client) return false
    
    try {
      await this.client.headObject({
        Bucket: this.config.s3.bucket,
        Key: filePath
      }).promise()
      return true
    } catch {
      return false
    }
  }

  async deleteFile(filePath: string): Promise<boolean> {
    if (!this.client) return false

    try {
      await this.client.deleteObject({
        Bucket: this.config.s3.bucket,
        Key: filePath
      }).promise()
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
    const cacheFile = this.config.cacheFile || '.s3-cache.json'
    
    try {
      if (fs.existsSync(cacheFile)) {
        const data = fs.readFileSync(cacheFile, 'utf8')
        const cacheData = JSON.parse(data)
        this.cache = new Map(Object.entries(cacheData))
      }
    } catch (error) {
      if (this.config.verbose) {
        console.warn(`Warning: Failed to load S3 cache file: ${error}`)
      }
    }
  }

  private saveCache(): void {
    const cacheFile = this.config.cacheFile || '.s3-cache.json'
    
    try {
      const cacheData = Object.fromEntries(this.cache)
      fs.writeFileSync(cacheFile, JSON.stringify(cacheData, null, 2))
    } catch (error) {
      if (this.config.verbose) {
        console.warn(`Warning: Failed to save S3 cache file: ${error}`)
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