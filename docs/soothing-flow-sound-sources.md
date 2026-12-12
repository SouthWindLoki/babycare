# 哄睡流程提示音

本轮音效来自用户在 Downloads 中提供的两个 MP3 文件，已复制并处理到 `public/audio/`，页面不再读取 Downloads 路径。

| 用途 | 原文件 | 项目资源 | 处理 |
| --- | --- | --- | --- |
| 叮：换步和换轮 | `3c7b57caafd7477294855b3244957708.mp3` | `public/audio/transition-ding.mp3` | 保留有效起音，截取约 1.5 秒并淡出 |
| 咚：坐抱满 5 分钟 | `敲打高音西藏颂钵_爱给网_aigei_com.mp3` | `public/audio/milestone-dong.mp3` | 保留颂钵自然衰减，截取 8 秒并淡出 |

音效由哄睡流程使用 AudioBufferSource 播放。关闭「转阶段提示音」后两种音效都静音，页面进入后台时不补播错过的提示。
