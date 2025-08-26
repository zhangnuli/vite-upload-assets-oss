<template>
  <div>
    <!-- 页面标题 -->
    <h1>🚀 Vite OSS Upload Plugin</h1>
    <p>演示各种媒体资源引入方式的OSS自动上传功能</p>

    <!-- Hero区域 - CSS背景图 -->
    <div class="hero-section">
      <h2>CSS背景图片示例</h2>
    </div>

    <!-- 直接导入的图片 -->
    <div class="asset-grid">
      <div class="asset-card">
        <img :src="logoUrl" alt="Logo" />
        <h3>直接导入</h3>
        <p>import logo from './assets/logo.png'</p>
      </div>

      <div class="asset-card">
        <img :src="bannerUrl" alt="Banner" />
        <h3>相对路径导入</h3>
        <p>import banner from '../assets/banner.jpg'</p>
      </div>

      <div class="asset-card">
        <img :src="dynamicImage" alt="Dynamic" />
        <h3>动态URL构造</h3>
        <p>new URL('./assets/image.png', import.meta.url)</p>
      </div>

      <div class="asset-card">
        <img :src="getDynamicImage('sample')" alt="Sample" />
        <h3>动态图片加载</h3>
        <p>函数式动态加载</p>
      </div>
    </div>

    <!-- 视频和音频示例 -->
    <div class="asset-grid">
      <div class="asset-card">
        <video :src="sampleVideo" controls width="200" height="150"></video>
        <h3>视频资源</h3>
        <p>MP4视频文件</p>
      </div>

      <div class="asset-card">
        <audio :src="sampleAudio" controls></audio>
        <h3>音频资源</h3>
        <p>MP3音频文件</p>
      </div>
    </div>

    <!-- 使用说明 -->
    <div style="margin-top: 3rem; text-align: left; max-width: 800px; margin-left: auto; margin-right: auto;">
      <h2>✨ 插件特性</h2>
      <ul>
        <li>🎯 <strong>自动识别</strong>：自动识别各种媒体资源引入方式</li>
        <li>🚀 <strong>智能上传</strong>：基于文件哈希的去重上传机制</li>
        <li>⚡ <strong>并发控制</strong>：可配置的并发上传数量</li>
        <li>💾 <strong>本地缓存</strong>：避免重复上传相同文件</li>
        <li>🔧 <strong>开发友好</strong>：开发模式可跳过上传</li>
        <li>📊 <strong>详细日志</strong>：上传进度和状态可视化</li>
      </ul>

      <h2>🎪 支持的引入方式</h2>
      <ol>
        <li><code>import image from './assets/image.png'</code> - 直接ES模块导入</li>
        <li><code>new URL('./assets/image.png', import.meta.url).href</code> - 动态URL构造</li>
        <li><code>background: url('./assets/bg.jpg')</code> - CSS中的url()引用</li>
        <li><code>&lt;img src="./assets/photo.jpg"&gt;</code> - HTML模板中的引用</li>
      </ol>

      <h2>📦 构建时的处理流程</h2>
      <p>
        在执行 <code>npm run build</code> 时，插件会：
      </p>
      <ol>
        <li>扫描所有媒体资源引用</li>
        <li>计算文件哈希值进行去重</li>
        <li>并发上传到阿里云OSS</li>
        <li>替换代码中的引用为CDN URL</li>
        <li>生成优化后的生产版本</li>
      </ol>
    </div>
  </div>
</template>

<script setup>
// 1. 直接导入 - 会被插件的 resolveId 和 load 钩子处理
import logoUrl from './assets/logo.jpg'

// 2. 相对路径导入 - 测试不同的路径解析
import bannerUrl from './assets/banner.jpg'

// 3. 动态URL构造 - 会被插件的 transform 钩子处理
const dynamicImage = new URL('./assets/dynamic.jpg', import.meta.url).href

// 4. 视频和音频资源
import sampleVideo from './assets/sample.mp4'
import sampleAudio from './assets/sample.mp3'

// 5. 动态图片加载函数
function getDynamicImage(name) {
  // 这种动态构造也会被 transform 钩子处理
  return new URL(`./assets/${name}.jpg`, import.meta.url).href
}
</script>