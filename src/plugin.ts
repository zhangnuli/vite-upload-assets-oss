import type { Plugin, ResolvedConfig } from 'vite'
import * as path from 'path'
import * as fs from 'fs'
import type { PluginOptions, AssetInfo } from './types'
import { CloudStorageFactory, type CloudStorageProvider } from './cloud-storage'
import './providers'
import { 
  isMediaAsset, 
  resolveAssetPath, 
  createAssetInfo,
  normalizePath,
  isAbsoluteUrl
} from './utils'

const PLUGIN_NAME = 'vite-cloud-upload'
const PLACEHOLDER_PREFIX = '___VITE_CLOUD_ASSET_START___'
const PLACEHOLDER_SUFFIX = '___VITE_CLOUD_ASSET_END___'

export function createViteCloudPlugin(options: PluginOptions): Plugin {
  let config: ResolvedConfig
  let provider: CloudStorageProvider
  let isProduction: boolean
  
  // 资源注册表：记录需要处理的资源
  const assetRegistry = new Map<string, string>() // 绝对路径 -> importer
  const processedAssets = new Set<string>() // 已处理的资源路径
  
  return {
    name: PLUGIN_NAME,
    enforce: 'pre', // 确保在Vite内置插件之前执行
    
    configResolved(resolvedConfig) {
      config = resolvedConfig
      isProduction = config.command === 'build'
      
      // 初始化云存储提供商
      provider = CloudStorageFactory.createProvider(options)
      
      // 初始化提供商
      if (isProduction) {
        provider.initialize().catch(error => {
          console.error(`[${PLUGIN_NAME}] Failed to initialize cloud provider:`, error)
        })
      }
    },

    // 🎯 核心钩子1: 拦截资源模块解析
    resolveId(id: string, importer?: string) {
      // 跳过开发模式（如果配置为跳过）
      if (!isProduction && options.dev === false) {
        return null
      }
      
      // 跳过已处理的资源
      if (id.includes('?cloud-processed')) {
        return null
      }
      
      // 检查是否为媒体资源导入
      if (importer && isMediaAsset(id, options)) {
        const resolvedPath = resolveAssetPath(id, importer, config.root)
        
        if (fs.existsSync(resolvedPath)) {
          // 注册到待处理列表
          assetRegistry.set(resolvedPath, importer)
          
          // 返回带标识的ID，避免与其他插件冲突
          return `${resolvedPath}?cloud-processed`
        }
      }
      
      return null
    },

    // 🎯 核心钩子2: 处理资源加载
    async load(id: string) {
      if (!id.includes('?cloud-processed')) {
        return null
      }
      
      const assetPath = id.replace('?cloud-processed', '')
      
      // 跳过开发模式的实际上传
      if (!isProduction && options.dev === false) {
        // 开发模式下返回本地路径
        const relativePath = path.relative(config.root, assetPath)
        return `export default "/${normalizePath(relativePath)}"`
      }
      
      // 生产模式：创建占位符，稍后在generateBundle中处理
      const encodedPath = Buffer.from(assetPath).toString('base64')
      const placeholder = `${PLACEHOLDER_PREFIX}${encodedPath}${PLACEHOLDER_SUFFIX}`
      return `export default "${placeholder}"`
    },

    // 🎯 核心钩子3: 转换代码内容
    transform(code: string, id: string) {
      // 跳过开发模式（如果配置为跳过）
      if (!isProduction && options.dev === false) {
        return null
      }
      
      let transformedCode = code
      let hasTransform = false
      
      // 处理 new URL() 构造的动态导入
      const urlConstructorRegex = /new\s+URL\s*\(\s*['"`]([^'"`]+?)['"`]\s*,\s*import\.meta\.url\s*\)(?:\.href)?/g
      
      transformedCode = transformedCode.replace(urlConstructorRegex, (match, assetPath) => {
        if (isMediaAsset(assetPath, options)) {
          const resolvedPath = resolveAssetPath(assetPath, id, config.root)
          
          if (fs.existsSync(resolvedPath)) {
            // 注册资源并创建占位符
            assetRegistry.set(resolvedPath, id)
            const encodedPath = Buffer.from(resolvedPath).toString('base64')
            const placeholder = `${PLACEHOLDER_PREFIX}${encodedPath}${PLACEHOLDER_SUFFIX}`
            hasTransform = true
            
            return isProduction 
              ? `"${placeholder}"`
              : `new URL("/${normalizePath(path.relative(config.root, resolvedPath))}", import.meta.url).href`
          }
        }
        return match
      })
      
      // 处理Object.assign映射中的资源引用 (Vue动态导入优化)
      const objectAssignRegex = /Object\.assign\(\{([^}]+)\}\)/g
      
      transformedCode = transformedCode.replace(objectAssignRegex, (match, content) => {
        let hasAssignTransform = false
        const transformedContent = content.replace(/"([^"]+?)"\s*:\s*([a-zA-Z_$][a-zA-Z0-9_$]*)/g, (innerMatch: string, assetPath: string, varName: string) => {
          if (isMediaAsset(assetPath, options)) {
            const resolvedPath = resolveAssetPath(assetPath, id, config.root)
            
            if (fs.existsSync(resolvedPath)) {
              // 注册资源并创建占位符
              assetRegistry.set(resolvedPath, id)
              const encodedPath = Buffer.from(resolvedPath).toString('base64')
              const placeholder = `${PLACEHOLDER_PREFIX}${encodedPath}${PLACEHOLDER_SUFFIX}`
              hasAssignTransform = true
              
              return isProduction 
                ? `"${assetPath}":"${placeholder}"`
                : innerMatch
            }
          }
          return innerMatch
        })
        
        if (hasAssignTransform) {
          hasTransform = true
          return `Object.assign({${transformedContent}})`
        }
        return match
      })
      
      // 处理CSS中的url()引用
      const cssUrlRegex = /url\s*\(\s*(['"]?)([^'")]+?)\1\s*\)/g
      
      transformedCode = transformedCode.replace(cssUrlRegex, (match, quote, assetPath) => {
        // 跳过绝对URL和data URL
        if (isAbsoluteUrl(assetPath) || assetPath.startsWith('data:') || assetPath.startsWith('#')) {
          return match
        }
        
        if (isMediaAsset(assetPath, options)) {
          const resolvedPath = resolveAssetPath(assetPath, id, config.root)
          
          if (fs.existsSync(resolvedPath)) {
            // 注册资源并创建占位符
            assetRegistry.set(resolvedPath, id)
            const encodedPath = Buffer.from(resolvedPath).toString('base64')
            const placeholder = `${PLACEHOLDER_PREFIX}${encodedPath}${PLACEHOLDER_SUFFIX}`
            hasTransform = true
            
            return isProduction 
              ? `url("${placeholder}")`
              : `url("/${normalizePath(path.relative(config.root, resolvedPath))}")`
          }
        }
        return match
      })
      
      return hasTransform ? { code: transformedCode, map: null } : null
    },

    // 🎯 核心钩子4: 生成最终输出
    async generateBundle(options, bundle) {
      if (!isProduction) {
        return
      }
      
      try {        
        // 收集所有需要上传的资源
        const assetsToUpload: AssetInfo[] = []
        
        for (const assetPath of assetRegistry.keys()) {
          if (!processedAssets.has(assetPath)) {
            const assetInfo = createAssetInfo(assetPath)
            if (assetInfo) {
              assetsToUpload.push(assetInfo)
              processedAssets.add(assetPath)
            }
          }
        }
        
        // 批量上传资源
        if (assetsToUpload.length > 0) {
          const assetsWithContent = assetsToUpload.map(asset => ({
            asset,
            content: fs.readFileSync(asset.filePath)
          }))
          await provider.uploadAssets(assetsWithContent)
        }
        
        // 替换所有占位符为云存储URL
        replacePlaceholdersInBundle(bundle)
        
      } catch (error) {
        console.error(`[${PLUGIN_NAME}] Error:`, error)
        this.error(`Cloud upload failed: ${error}`)
      }
    },

    // 构建结束时清理资源
    buildEnd() {
      if (provider) {
        provider.cleanup()
      }
    }
  }

  // 🛠️ 工具方法：替换bundle中的占位符
  function replacePlaceholdersInBundle(bundle: any) {
    const placeholderRegex = new RegExp(
      `${PLACEHOLDER_PREFIX.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}(.+?)${PLACEHOLDER_SUFFIX.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}`,
      'g'
    )
    
    for (const [fileName, chunk] of Object.entries(bundle)) {
      if ((chunk as any).type === 'chunk') {
        // 处理占位符替换
        ;(chunk as any).code = (chunk as any).code.replace(placeholderRegex, (match: string, encodedPath: string) => {
          const assetPath = Buffer.from(encodedPath, 'base64').toString('utf8')
          const result = provider.getUploadResult(assetPath)
          if (result && result.success) {
            return result.url
          }
          
          // fallback: 返回原始路径
          const relativePath = path.relative(config.root, assetPath)
          return `/${normalizePath(relativePath)}`
        })
        
        // 处理Vite生成的本地资源引用，替换为云存储URL
        const localAssetRegex = /new URL\("\.\.\/local-assets\/([^"]+)",import\.meta\.url\)\.href/g
        ;(chunk as any).code = (chunk as any).code.replace(localAssetRegex, (match: string, assetName: string) => {
          // 根据生成的资源名称查找对应的原始文件
          for (const [originalPath, uploadResult] of provider.getAllUploadResults().entries()) {
            if (typeof originalPath === 'string') {
              const originalBaseName = path.basename(originalPath, path.extname(originalPath))
              if (assetName.includes(originalBaseName) && uploadResult.success) {
                return `"${uploadResult.url}"`
              }
            }
          }
          return match
        })
        
        // 处理变量赋值中的本地资源引用
        const variableAssignRegex = /=""\+new URL\("\.\.\/local-assets\/([^"]+)",import\.meta\.url\)\.href/g
        ;(chunk as any).code = (chunk as any).code.replace(variableAssignRegex, (match: string, assetName: string) => {
          // 根据生成的资源名称查找对应的原始文件
          for (const [originalPath, uploadResult] of provider.getAllUploadResults().entries()) {
            if (typeof originalPath === 'string') {
              const originalBaseName = path.basename(originalPath, path.extname(originalPath))
              if (assetName.includes(originalBaseName) && uploadResult.success) {
                return `="${uploadResult.url}"`
              }
            }
          }
          return match
        })
        
        // 处理单独的new URL模式（无前置字符串拼接）
        const simpleUrlRegex = /new URL\("\.\.\/local-assets\/([^"]+)",import\.meta\.url\)\.href/g
        ;(chunk as any).code = (chunk as any).code.replace(simpleUrlRegex, (match: string, assetName: string) => {
          // 根据生成的资源名称查找对应的原始文件
          for (const [originalPath, uploadResult] of provider.getAllUploadResults().entries()) {
            if (typeof originalPath === 'string') {
              const originalBaseName = path.basename(originalPath, path.extname(originalPath))
              if (assetName.includes(originalBaseName) && uploadResult.success) {
                return `"${uploadResult.url}"`
              }
            }
          }
          return match
        })
        
      } else if ((chunk as any).type === 'asset' && typeof (chunk as any).source === 'string') {
        ;(chunk as any).source = (chunk as any).source.replace(placeholderRegex, (match: string, encodedPath: string) => {
          const assetPath = Buffer.from(encodedPath, 'base64').toString('utf8')
          const result = provider.getUploadResult(assetPath)
          if (result && result.success) {
            return result.url
          }
          
          // fallback: 返回原始路径
          const relativePath = path.relative(config.root, assetPath)
          return `/${normalizePath(relativePath)}`
        })
      }
    }
  }
}