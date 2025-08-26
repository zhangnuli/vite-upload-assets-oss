import * as path from 'path'
import * as fs from 'fs'
import { createHash } from 'crypto'
import { lookup } from 'mime-types'
import type { AssetInfo, PluginOptions, CacheEntry } from './types'

/**
 * 检查文件是否为媒体资源
 */
export function isMediaAsset(filePath: string, options: PluginOptions): boolean {
  const ext = path.extname(filePath).toLowerCase().slice(1)
  return options.include.includes(ext) && !(options.exclude?.includes(ext) ?? false)
}

/**
 * 计算文件哈希值
 */
export function calculateFileHash(content: Buffer): string {
  return createHash('md5').update(content).digest('hex')
}

/**
 * 生成短哈希（前8位）
 */
export function generateShortHash(hash: string): string {
  return hash.slice(0, 8)
}

/**
 * 解析相对路径为绝对路径
 */
export function resolveAssetPath(relativePath: string, importer: string, root: string): string {
  // 处理 './assets/image.png' 或 '../images/banner.jpg'
  if (relativePath.startsWith('./') || relativePath.startsWith('../')) {
    return path.resolve(path.dirname(importer), relativePath)
  }
  
  // 处理 '@/assets/image.png' 别名路径
  if (relativePath.startsWith('@/')) {
    return path.resolve(root, 'src', relativePath.slice(2))
  }
  
  // 处理 '/assets/image.png' 公共资源路径
  if (relativePath.startsWith('/')) {
    return path.resolve(root, 'public', relativePath.slice(1))
  }
  
  // 其他相对路径
  return path.resolve(path.dirname(importer), relativePath)
}

/**
 * 生成云存储文件路径
 */
export function generateCloudPath(originalPath: string, hash: string, options: PluginOptions): string {
  const ext = path.extname(originalPath)
  const shortHash = generateShortHash(hash)
  
  if (options.prefix) {
    return options.prefix
      .replace(/\[hash:8\]/g, shortHash)
      .replace(/\[hash\]/g, hash)
      .replace(/\[ext\]/g, ext)
      .replace(/\[name\]/g, path.basename(originalPath, ext))
  }
  
  return `assets/${shortHash}${ext}`
}

/**
 * 生成CDN URL
 */
export function generateCDNUrl(ossPath: string, publicPath: string): string {
  const normalizedPublicPath = publicPath.endsWith('/') ? publicPath : publicPath + '/'
  return normalizedPublicPath + ossPath
}

/**
 * 读取文件并生成资源信息
 */
export function createAssetInfo(filePath: string): AssetInfo | null {
  try {
    if (!fs.existsSync(filePath)) {
      return null
    }
    
    const stat = fs.statSync(filePath)
    if (!stat.isFile()) {
      return null
    }
    
    const content = fs.readFileSync(filePath)
    const hash = calculateFileHash(content)
    const mimeType = lookup(filePath) || 'application/octet-stream'
    
    return {
      filePath,
      fileName: path.basename(filePath),
      fileSize: stat.size,
      fileHash: hash,
      mimeType
    }
  } catch (error) {
    return null
  }
}

/**
 * 加载缓存数据
 */
export function loadCache(cacheFile: string): Map<string, CacheEntry> {
  const cache = new Map<string, CacheEntry>()
  
  try {
    if (fs.existsSync(cacheFile)) {
      const data = fs.readFileSync(cacheFile, 'utf-8')
      const entries = JSON.parse(data) as Array<[string, CacheEntry]>
      
      for (const [key, entry] of entries) {
        cache.set(key, entry)
      }
    }
  } catch (error) {
    // 忽略缓存加载错误
  }
  
  return cache
}

/**
 * 保存缓存数据
 */
export function saveCache(cache: Map<string, CacheEntry>, cacheFile: string): void {
  try {
    const entries = Array.from(cache.entries())
    fs.writeFileSync(cacheFile, JSON.stringify(entries, null, 2))
  } catch (error) {
    // 忽略缓存保存错误
  }
}

/**
 * 格式化文件大小
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

/**
 * 创建目录（如果不存在）
 */
export function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true })
  }
}

/**
 * 检查是否为绝对URL
 */
export function isAbsoluteUrl(url: string): boolean {
  return /^https?:\/\//.test(url)
}

/**
 * 规范化路径分隔符（统一为POSIX风格）
 */
export function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/')
}

// 向后兼容的导出别名
export const generateOSSPath = generateCloudPath