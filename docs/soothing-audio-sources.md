# Babycare 哄睡音频素材清单

记录 BABYCARE-V3 的原始素材清点和 BABYCARE-V7 的白噪音目录更新。原始清点日期为 2026-11-26；抽油烟机资源与哄睡流程接入于 2026-12-14，均为上海时间。[原始飞书 PRD](https://rcn9eqhk7gv2.feishu.cn/wiki/M9mJwV2PLiLQ9HkQEqkc0k3pnLh)

原始素材来自本人在工作台补充的下载目录 `宝宝音乐库`，抽油烟机录音另由本人提供。页面从 `public/audio/` 读取音频。原始清点以 FFprobe 核对编码和时长，并用 FFmpeg 解码分析当时白噪音首尾各 20 秒。

## 白噪音

| 条目 | 本地录音 | 时长 | 核对结果 | 状态 |
| --- | --- | --- | --- | --- |
| 嘘嘘声 | `嘘嘘声.mp3` (`public/audio/shushing.mp3`) | 2:06.35 | MP3，可解码。首尾平均电平分别为 −26.3 和 −28.1 dBFS，峰值为 −0.8 和 −11.0 dBFS。来源页面、录制者和许可待查。 | 可试听，授权待核对 |
| 抽油烟机 | `厨房油烟机工作的声音_爱给网_aigei_com.mp3` (`public/audio/kitchen-hood.mp3`) | 5:00.05 | MP3，44.1 kHz、立体声、320 kbps，可解码，FFprobe 时长 300.047937 秒。来源文件由本人提供，页面显示为「抽油烟机」。来源页面、录制者和许可待查。 | 可试听，授权待核对 |
| 吹风机 | `嬰兒睡眠_【白噪音系列】_Dyson_吹風機聲_【2小時不斷】_128k.m4a`（项目内转码为 `public/audio/hair-dryer.mp3`） | 2:00:09.26 | 原始 AAC 可解码，页面使用单声道 MP3 转码版，约 83 MB，低于 GitHub 单文件限制。首尾平均电平分别为 −16.8 和 −18.4 dBFS，峰值为 −1.7 和 0.0 dBFS。文件名描述设备和用途，来源页面、录制者和许可待查。 | 可试听，授权待核对 |

## 哄睡曲

按本人返工决定，哄睡曲改用 `宝宝哄睡胎教_催眠阿尔法脑波轻音乐_试听章节.zip` 的试听章节。本期目录仍列六首。本候选按 ZIP 编号取 001 至 006，显示文件名中的标题。007 至 015 保留在素材清单。

本轮重新核对了 ZIP 的全部 15 段 MP3。时长四舍五入到秒。ZIP 只包含音频文件，嵌入标签仅标注编码器。具体录音来源、权利人和许可均待核对。

| 编号 | 归档曲名 | 时长 | 站点文件 |
| --- | --- | --- |
| 001 | 哄睡轻音乐α波宝贝安睡 | 2:00 | `public/audio/lullaby-001.mp3` |
| 002 | 哄睡轻音乐-阿尔法波安抚 | 1:59 | `public/audio/lullaby-002.mp3` |
| 003 | 哄睡轻音乐-阿尔法波梦境 | 0:54 | `public/audio/lullaby-003.mp3` |
| 004 | 哄睡轻音乐-阿尔法波宁静夜 | 1:19 | `public/audio/lullaby-004.mp3` |
| 005 | 哄睡轻音乐-安魂小夜曲 | 0:15 | `public/audio/lullaby-005.mp3` |
| 006 | 哄睡轻音乐-安睡小天才 | 1:56 | `public/audio/lullaby-006.mp3` |
| 007 | 哄睡轻音乐-晨曦中的低语 | 2:30 |
| 008 | 哄睡轻音乐-风之谷的宁静 | 2:38 |
| 009 | 哄睡轻音乐-风之轻吻 | 1:32 |
| 010 | 哄睡轻音乐-风之细语 | 1:42 |
| 011 | 风中呢喃 | 1:07 |
| 012 | 风中呢喃的温柔 | 1:34 |
| 013 | 风中飘来的琴声 | 2:36 |
| 014 | 风中琴韵 | 2:00 |
| 015 | 幻想α乐园 | 1:40 |

白噪音接入需核实录音许可，歌曲还需核实词曲与具体录音的使用权。许可需覆盖复制、打包、分发和应用内播放，并落实适用的署名和编辑条件。表中资源的授权仍待核对。

## 抽油烟机资源

工单 `BABYCARE-V7` 使用本人提供的录音，原样复制为 `public/audio/kitchen-hood.mp3`。文件大小为 12,004,876 字节。

哄睡音频页在白噪音目录中以「抽油烟机」替换「嗯嗯声」，目录时长为 300.048 秒，播放器默认单曲循环。哄睡流程默认选择「嘘嘘声」，并可从同一目录选择「抽油烟机」和其他可播放白噪音或哄睡曲。

### GitHub 文件体积检查

本轮检查工作树拟提交文件及相对 `origin/main` 的可达对象。当前最大文件仍为 `public/audio/hair-dryer.mp3`，86,512,052 字节。新增 `public/audio/kitchen-hood.mp3` 为 12,004,876 字节，低于 GitHub 普通 Git 的 100 MiB 单文件限制。

## BABYCARE-V3 候选检出记录

页面基线是 2026-11-26 发布的首页「哄睡音频」标签页。本地页面快照 `4ff80598600981295aac717a9f5df190dbe24565` 的首页、导航、样式和旧链接跳转页与部署记录的文件指纹一致。将快照播放器中的吹风机路径和分组循环设置复原为发布时的值后，播放器指纹也一致。

该候选的八个可播放文件均由 Git 跟踪，检出后位于 `public/audio/`。当前版本的回归和浏览器测试入口见 [README](../README.md#开发与验证)。当时的本机预览命令如下，预览使用独立的临时数据目录。

```sh
docker build -t babycare-audio-preview .
docker run --rm --tmpfs /app/data -p 127.0.0.1:18746:3000 babycare-audio-preview
```

打开 `http://127.0.0.1:18746/#soothing-audio`，点击播放逐项检查。等待较短的曲目播完，确认同一条从头继续播放，再切换到另一条检查循环。试听片段的文件内容与原 ZIP 001–006 已逐项比对。

## GitHub 文件体积

比较基线为 `SouthWindLoki/babycare` 的本地远端跟踪引用 `origin/main`，提交 `0b538ae00eb9fc388af5390573ea5513e46aa536`。候选从该提交创建。以下命令分别列出候选树中最大的文件和相对基线新增的可达对象，大小单位为字节。

```sh
git ls-tree -rl HEAD | sort -k4,4nr | head -5
git rev-list --objects HEAD ^0b538ae00eb9fc388af5390573ea5513e46aa536 |
  git cat-file --batch-check='%(objecttype) %(objectname) %(objectsize) %(rest)' |
  sort -k3,3nr | head -5
```

两项检查的最大文件均为 `public/audio/hair-dryer.mp3`，86,512,052 字节，低于 [GitHub 普通 Git 的 100 MiB 单文件上限](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)。旧本地提交 `7ba0ebd` 的 `public/audio/hair-dryer.m4a` 为 116,591,405 字节，对象 `6c87dedf3935bcf547c8d3e37e16e0472342d21a`。候选使用同一录音的单声道 MP3 转码文件，旧超限对象不在候选可达历史中。复核时以实际目标分支的提交为基线重新运行以上检查。
