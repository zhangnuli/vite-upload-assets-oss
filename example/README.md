# Vite OSS Upload Plugin - 示例项目

这是一个演示 `vite-upload-assets-oss` 插件功能的Vue 3项目。

## 🚀 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置OSS

复制环境变量模板：
```bash
cp .env.example .env
```

编辑 `.env` 文件，填入您的阿里云OSS配置：
```env
VITE_OSS_ACCESS_KEY_ID=your-access-key-id
VITE_OSS_ACCESS_KEY_SECRET=your-access-key-secret  
VITE_OSS_BUCKET=your-bucket-name
VITE_OSS_REGION=oss-cn-hangzhou
VITE_CDN_URL=https://your-cdn-domain.com/
```

### 3. 准备测试资源

在 `src/assets/` 目录下放入以下测试文件：
- `logo.png` - 网站logo图片
- `banner.jpg` - 横幅图片  
- `dynamic.png` - 动态加载图片
- `sample.jpg` - 示例图片
- `hero-bg.jpg` - 英雄区域背景图
- `sample.mp4` - 示例视频文件
- `sample.mp3` - 示例音频文件

### 4. 运行项目

开发模式（不上传OSS）：
```bash
npm run dev
```

生产构建（自动上传OSS）：
```bash
npm run build
```

预览构建结果：
```bash
npm run preview
```

## 📁 项目结构

```
example/
├── src/
│   ├── assets/          # 媒体资源文件
│   ├── App.vue          # 主组件，演示各种资源引用方式
│   ├── main.ts          # 应用入口
│   └── style.css        # 样式文件，包含CSS背景图引用
├── vite.config.ts       # Vite配置，包含插件配置
├── .env.example         # 环境变量模板
└── package.json
```

## 🎪 演示功能

这个示例项目演示了以下资源引入方式：

### 1. ES模块直接导入
```javascript
import logoUrl from './assets/logo.png'
```

### 2. 动态URL构造
```javascript
const image = new URL('./assets/image.png', import.meta.url).href
```

### 3. CSS url()引用
```css
.hero-section {
  background-image: url('./assets/hero-bg.jpg');
}
```

### 4. 模板中的资源引用
```vue
<img :src="logoUrl" alt="Logo" />
<video :src="videoUrl" controls></video>
```

## ⚙️ 插件配置说明

在 `vite.config.ts` 中的插件配置：

```typescript
createViteOSSPlugin({
  oss: {
    accessKeyId: process.env.VITE_OSS_ACCESS_KEY_ID,
    accessKeySecret: process.env.VITE_OSS_ACCESS_KEY_SECRET,
    bucket: process.env.VITE_OSS_BUCKET,
    region: process.env.VITE_OSS_REGION
  },
  include: ['png', 'jpg', 'jpeg', 'gif', 'svg', 'mp4', 'webm', 'wav', 'mp3'],
  prefix: 'assets/[hash:8].[ext]',
  publicPath: process.env.VITE_CDN_URL,
  dev: false,         // 开发模式不上传
  verbose: true,      // 显示详细日志
  cache: true,        // 启用缓存
  minSize: 1024       // 最小1KB才上传
})
```

## 🔍 观察构建过程

运行 `npm run build` 时，注意观察：

1. **控制台输出**：显示上传进度和统计信息
2. **生成的文件**：`dist/` 目录中的HTML、CSS、JS文件
3. **OSS文件**：检查OSS存储桶中是否有新上传的文件
4. **URL替换**：查看构建后的文件，确认资源引用已替换为CDN URL

## 🐛 故障排除

### OSS配置问题
- 确认Access Key和Secret正确
- 检查OSS存储桶权限设置
- 验证Region配置无误

### 资源未上传
- 检查文件大小是否超过 `minSize` 限制
- 确认文件扩展名在 `include` 列表中
- 查看控制台错误信息

### 开发模式问题
- `dev: false` 确保开发时不上传
- 使用相对路径确保开发时资源可访问