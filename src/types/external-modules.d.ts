/**
 * 外部模块类型声明
 * External Module Type Declarations
 */

// 阿里云OSS SDK
declare module 'ali-oss' {
  interface OSSOptions {
    accessKeyId: string
    accessKeySecret: string
    bucket?: string
    region?: string
    endpoint?: string
    secure?: boolean
    timeout?: number
  }

  class OSS {
    constructor(options: OSSOptions)
    put(name: string, file: Buffer, options?: any): Promise<any>
    head(name: string): Promise<any>
    delete(name: string): Promise<any>
    getBucketInfo(bucket?: string): Promise<any>
  }

  export = OSS
}

// 腾讯云COS SDK
declare module 'cos-nodejs-sdk-v5' {
  interface COSOptions {
    SecretId: string
    SecretKey: string
    Protocol?: string
    Domain?: string
    Timeout?: number
  }

  interface COSParams {
    Bucket: string
    Region: string
    Key?: string
    Body?: Buffer
    ContentType?: string
  }

  class COS {
    constructor(options: COSOptions)
    putObject(params: COSParams, callback: (err: any, data: any) => void): void
    headObject(params: COSParams, callback: (err: any, data: any) => void): void
    deleteObject(params: COSParams, callback: (err: any, data: any) => void): void
    getBucket(params: COSParams, callback: (err: any, data: any) => void): void
  }

  export = COS
}

// AWS SDK (简化版)
declare module 'aws-sdk' {
  interface AWSConfig {
    update(options: any): void
  }

  interface S3Options {
    endpoint?: string
    s3ForcePathStyle?: boolean
    httpOptions?: {
      timeout?: number
    }
  }

  interface S3Params {
    Bucket: string
    Key?: string
    Body?: Buffer
    ContentType?: string
    ACL?: string
  }

  class S3 {
    constructor(options?: S3Options)
    upload(params: S3Params): {
      promise(): Promise<any>
    }
    headBucket(params: { Bucket: string }): {
      promise(): Promise<any>
    }
    headObject(params: S3Params): {
      promise(): Promise<any>
    }
    deleteObject(params: S3Params): {
      promise(): Promise<any>
    }
  }

  export const config: AWSConfig
  export { S3 }
}

// 华为云OBS SDK
declare module 'esdk-obs-nodejs' {
  interface OBSOptions {
    access_key_id: string
    secret_access_key: string
    server: string
    signature?: string
    timeout?: number
  }

  interface OBSParams {
    Bucket: string
    Key?: string
    Body?: Buffer
    ContentType?: string
  }

  class ObsClient {
    constructor(options: OBSOptions)
    putObject(params: OBSParams, callback: (err: any, result: any) => void): void
    getObjectMetadata(params: OBSParams, callback: (err: any, result: any) => void): void
    deleteObject(params: OBSParams, callback: (err: any, result: any) => void): void
    getBucketMetadata(params: { Bucket: string }, callback: (err: any, result: any) => void): void
  }

  export = ObsClient
}

// mime-types
declare module 'mime-types' {
  export function lookup(path: string): string | false
}