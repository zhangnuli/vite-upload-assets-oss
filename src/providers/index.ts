/**
 * 云存储提供商注册
 * Cloud Storage Providers Registration
 */

import { CloudStorageFactory } from '../cloud-storage'
import { OSSProvider } from './oss-provider'
import { COSProvider } from './cos-provider'
import { S3Provider } from './s3-provider'
import { OBSProvider } from './obs-provider'

// 注册所有云存储提供商
CloudStorageFactory.registerProvider('oss', OSSProvider)
CloudStorageFactory.registerProvider('cos', COSProvider)
CloudStorageFactory.registerProvider('s3', S3Provider)
CloudStorageFactory.registerProvider('obs', OBSProvider)

// 导出所有提供商
export { OSSProvider } from './oss-provider'
export { COSProvider } from './cos-provider'
export { S3Provider } from './s3-provider'
export { OBSProvider } from './obs-provider'

// 导出配置类型
export type { OSSConfig } from './oss-provider'
export type { COSConfig } from './cos-provider'
export type { S3Config } from './s3-provider'
export type { OBSConfig } from './obs-provider'

// 联合配置类型
export type AllCloudConfig = 
  | import('./oss-provider').OSSConfig
  | import('./cos-provider').COSConfig
  | import('./s3-provider').S3Config
  | import('./obs-provider').OBSConfig