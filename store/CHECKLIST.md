# Chrome Web Store 提交清单

## 必需材料

### 图标
- [x] `icon_128.svg` - 128x128 图标 (需转换为 PNG)

### 宣传图片
- [x] `banner_small_440x280.svg` - Small promo tile 440x280 (需转换为 PNG/JPEG)
- [x] `banner_marquee_1400x560.svg` - Marquee 1400x560 (需转换为 PNG/JPEG)

### 描述
- [x] `description_en.md` - 英文描述
- [x] `description_zh.md` - 中文描述

### 隐私政策
- [x] `privacy_policy.md` - 隐私政策

## 转换命令

使用以下命令将 SVG 转换为 PNG（需要安装 Inkscape 或使用在线工具）:

```bash
# 使用 Inkscape
inkscape -w 128 -h 128 icon_128.svg -o icon_128.png
inkscape -w 440 -h 280 banner_small_440x280.svg -o banner_small_440x280.png
inkscape -w 1400 -h 560 banner_marquee_1400x560.svg -o banner_marquee_1400x560.png

# 或使用 ImageMagick
convert -background none icon_128.svg icon_128.png
convert -background none banner_small_440x280.svg banner_small_440x280.png
convert -background none banner_marquee_1400x560.svg banner_marquee_1400x560.png

# 或使用 rsvg-convert (librsvg)
rsvg-convert -w 128 -h 128 icon_128.svg -o icon_128.png
rsvg-convert -w 440 -h 280 banner_small_440x280.svg -o banner_small_440x280.png
rsvg-convert -w 1400 -h 560 banner_marquee_1400x560.svg -o banner_marquee_1400x560.png
```

## 截图要求

需要准备 1-5 张截图，尺寸要求：
- 1280x800 或 640x400

建议截图内容：
1. 自动解码 JWT 的效果
2. URL 解码效果
3. 设置页面
4. 右键菜单
5. 多种格式同时解码的效果

## Chrome Web Store 发布步骤

1. 访问 https://chrome.google.com/webstore/devconsole
2. 支付一次性 $5 开发者注册费（如果还没注册）
3. 点击 "New Item"
4. 上传 ZIP 文件（从 GitHub Actions 下载）
5. 填写商品信息：
   - 语言：English / 中文（简体）
   - 描述：复制 description_*.md 内容
   - 分类：Developer Tools
   - 隐私政策 URL：托管到 GitHub Pages 或直接链接到 repo 中的文件
6. 上传图标和宣传图片
7. 上传截图
8. 提交审核

## 注意事项

- 首次审核通常需要 1-3 个工作日
- 确保 manifest.json 中的权限说明清楚
- 隐私政策必须可公开访问
- 版本号需要在每次更新时递增
