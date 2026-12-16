# 听山亭

![暮色里从木阶望向听山亭](listening/eaves.jpg)

第一次去，建议从棋亭出来，沿栏杆走。起初只能看见山石和一面小木牌。过了桥，向右一转，才看见一扇亮着的圆窗。走上第一段台阶，窗口正中有一只铜轮。

## 一座亭的两种走法

沿阶上去，在案上描一条远山的轮廓，试着拨一下弦。先只留第一项谐波，再推到十六项。倘若画的是锯齿状的山，和缓的朱线会渐渐长出棱角。声音里也多了一些尖利的东西。这时再去读《傅里叶级数》，开头那个关于基底的问题，就有了一个可以拿手试的例子。

也可以从柱外绕过去。坐在西侧，眼前是旧院屋脊。站到案子背后，看见相框的木撑。再走到亭外，隔着圆窗回望，原先框在里面的远山，换成了刚才走过的栈道。

| 转过石壁 | 到达亭前 |
| --- | --- |
| ![从西崖木阶望向听山亭](listening/stairs.jpg) | ![从入口看圆窗和书案](listening/front.jpg) |

### 路线和操作

- 入口保留「直接阅读」。走进云庭后，按 **M** 打开书卷，选「地图」及「听山亭 · 指路」。动一下方向键或转头即可自己走。
- **WASD** 行走，**Shift** 跑，**空格** 跳跃，在合适的窗口可翻窗。对准器物按 **E**。**Z** 远眺，**I** 隐藏或恢复界面，**Esc** 暂停。
- 触屏可拖动摇杆和画面，点物件提示。坐下后右侧有望远镜，可继续拖动镜头。轻触「起身」回到坐下前的位置。
- 在设置中可选择「只听山声」。声音总开关仍然有效。风声随位置和夜色变化，泉水和风铃随朝向移到左右耳，石板与木栈有不同脚步声。听山仪只在手动拨弦时发声。
- 深夜到东边茶榭坐下，抬头看日轮上方。日期决定月面明暗，四个时辰预设只改变光照。详见[东榭见月](moonlight.md)。

![在临云茶榭坐下后抬头望向月亮](listening/second-moon.jpg)

## 案上的东西

![夜里从案前看山](listening/desk.jpg)

桌面离地 83 厘米，左边是《骑往海边》的原照，点相框可回到游记。纸签摘自《临江仙·闻有灯光秀在湖畔》末句。线装本的签题、曲柄、画纸与《傅里叶级数》相连。茶、笔、黄铜装置和亭子均为场景设计，装置是为文章做的新实验。

[开尔文的谐波分析仪](https://collection.sciencemuseumgroup.org.uk/objects/co60669/kelvins-harmonic-analyser-harmonic-analyser)给了我把曲线和有重量的轮子放在一起的想法。这里用偏心销驱动横向滑架，红笔的高度直接取自算出的谐波和。实际计算交给[离散傅里叶分析](../../../src/scripts/mountain-world/instrument-wave.ts)。256 个等间隔采样点首尾相接，保留 1 到 24 项。纸张保留均值，发声时剔除直流量，将同一组正余弦系数交给 [PeriodicWave](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/createPeriodicWave)。196 Hz 是重复频率，实际听到的基音随所画曲线而变。草图和谐波数保存在本机。

| 到案前 | 描山与拨弦 | 阅读与回程 |
| --- | --- | --- |
| ![从候云台沿地图指路到案前](listening/phone-instrument.jpg) | ![触控绘出新山线，调到十六项](listening/phone-curve.jpg) | ![打开傅里叶级数原文](listening/phone-fourier.jpg) |
| ![收卷后案上保留手画的山](listening/phone-return.jpg) | ![茶榭望月](listening/phone-seated.jpg) | ![远眺日轮台](listening/phone-zoom.jpg) |

书卷记住最近十二处阅读位置，按段落和段内偏移恢复。数学、游记、诗词与小说之间有八组相互参照的文章，英译已有的七组也可以来回读。行旅照片可以单独翻看。分享使用原文地址。能对应旧站原文的 86 篇保留通往旧站 Giscus 讨论区的入口。

![从雪词翻到四年前的种子](listening/verse.jpg)

## 从实景到建模

[网师园](https://ylj.suzhou.gov.cn/szsylj/sjyc/201905/8aaf3adcfdaf485dada9a071aac3867f.shtml)让我把转折留给行走的人。参考[悬空寺的挑梁](https://www.byhs.net.cn/culture_detial/77.html)，桥下加了托梁、斜撑与出挑的岩肩。朝外看，近处的松用实枝和多层针叶做轮廓，中间断开成雾，最远处保留旧院原有的全景山水。取景参考了[郭熙《早春图》](https://digitalarchive.npm.gov.tw/Collection/Detail?dep=P&id=47)、[黄山](https://whc.unesco.org/pg.cfm?CID=31&ID_SITE=547&l=EN)和 [Firewatch 的环境美术](https://www.gdcvault.com/play/1023708/The-Art-of)。

[Bruno Simon 的作品集](https://www.bruno-simon.com/)启发了在路上发现内容的做法。灯下的色温和桌面的亮度落差参考了 [John Alcott 谈烛光摄影](https://theasc.com/article/flashback-barry-lyndon/)。比较过 [Poly Haven](https://polyhaven.com/textures) 的材质与环境资源，以及 [Sonniss 的森林录音](https://sonniss.com/sound-effects/forest-ambiences/)。最终复用站内的木石、松针、纸张和云鹤纹，另写程序模型、光照和 Web Audio。新增的旅行照片纹理约 41 KiB。

![从案后看见相框的木撑和旧院屋脊](listening/deskback.jpg)

### 从眼高检查

| 部位 | 采用的尺度及检查方法 |
| --- | --- |
| 栈桥 | 桥面宽 1.74 米，中心线经过 z = 5.47，再转入 x = −23 的上山木阶。检查原花圃石头、松干与护栏交界，桥面两端均可通行。 |
| 木阶 | 两段分别 5 级、8 级。踏深 38 厘米，级高 15 厘米。地坪由 0.30 米升至 2.25 米。沿中线和偏左、偏右各 36 厘米处，逐级向下投射射线，核对网格与人物落脚面。 |
| 檐下 | 站姿眼高 1.68 米，灯穗和铃下纸笺净高均超过 2 米。瓦当与椽头保留各自的实例矩阵。灯罩的纸面沿灯芯、边框与视角改变亮度。 |
| 外廊 | 旧版侧柱和护栏只隔 50 厘米。终版平台边长 7.44 米。按人物直径 64 厘米，取两条相距 11 厘米的路线完整绕亭，检查椅背、柱脚及窗后四角。案后净宽约 92 厘米。 |
| 书案 | 案心坐标为 (−23, −8.70)。局部接触阴影跟随茶盏、相框、书和仪器。流畅档关闭屏幕空间环境光遮蔽后，器物依然有落点。 |

### 复拍

下面三组为开发首轮与生产版对照，最后一组为外廊拓宽后的两次生产版同机位检查。桥头和屋顶按同一坐标复拍，书案按移动后的案心复拍。

| 第一轮 | 复修后 |
| --- | --- |
| ![木牌被立柱遮住，石块穿桥](listening/first-bank.jpg) | ![改好立柱和桥面交接](listening/bank.jpg) |
| ![原先空旷的屋顶](listening/first-roof.jpg) | ![梁、椽、檩木和脊下构造](listening/roof.jpg) |
| ![最早的案前近景](listening/first-wheel.jpg) | ![调整过接触阴影、笔、题签与热气的书案](listening/wheel.jpg) |
| ![低枝遮住了外廊转角](listening/unpruned.jpg) | ![同一机位检查修剪后的外廊](listening/back.jpg) |

![黄昏从窗外看进书案](listening/stroll.jpg)

![圆窗外侧看回亭中](listening/outside.jpg)

## 如何复拍

[复拍脚本](../../../tools/review-court.mjs)用 Chrome 打开生产预览。它沿用仓库已有的 `PLAYWRIGHT_MODULE` 配置，可指向本机的 `playwright-core`。这个工具只在开发时用到。启动 `npm run preview` 后，在另一个终端运行下面的命令。端口以本机预览地址为准。

```sh
node tools/review-court.mjs http://127.0.0.1:4321/MyPage/ corner reverse roof
node tools/review-court.mjs http://127.0.0.1:4321/MyPage/en/ touch
```

省略机位名称会拍摄全部十二个视角并走一遍触屏路线。默认输出在 `.astro/court-views`，可用 `COURT_SCREENSHOTS` 指定不同的输出目录。静态机位使用访客位置恢复。触屏路线从候云台出发，依次点地图、走上木阶、描线、拨弦、翻开数学笔记，再查阅项目和简历，收卷回到亭里。

## 维护与验收

- 几何、碰撞、地图和步行高度共用 [RIDGE 尺寸](../../../src/scripts/mountain-world/hall-terrace.ts)。[听山亭](../../../src/scripts/mountain-world/listening-pavilion.ts)在旧院模型装配完毕后接入，避免改变既有构件的匹配顺序。亭、桥、桌面和座椅分别按材质合批。近景器物随距离显示，松针使用实例绘制。可参看 [Three.js 的批量绘制说明](https://threejs.org/manual/pages/optimize-lots-of-objects.html)。
- 新实验由[模型](../../../src/scripts/mountain-world/instrument-model.ts)、[绘图](../../../src/scripts/mountain-world/instrument-plot.ts)、[控制与声音](../../../src/scripts/mountain-world/instrument.ts)组成。进一步关联文章时，在 [folio-marks](../../../src/scripts/mountain-world/folio-marks.ts) 填原文 ID，书卷按语言版本找实际地址。没有对应译文会自动隐藏关联。
- 在项目根目录运行 `npm run check:world`、`node --experimental-strip-types --test --test-concurrency=2 tests/world-*.test.mjs tests/meridian-*.test.mjs`、`npm run build`。本次世界测试 136 项、Meridian 测试 7 项均通过。生成 488 个 HTML 页面，检查到 4,063 处指向站内的链接、图片或书卷引用，未发现缺失文件。中文 98 篇、英文 94 篇和部署版搜索目录逐条一致。
- 生产预览用 Chrome 检查。手机为 390 × 740 和 740 × 390 的触控模拟。实走使用地图引路、键鼠与触屏事件，复拍使用浏览器本身的会话位置恢复功能。禁用 WebGL 后，中英文静态站都能进入。未向线上讨论区提交内容。
- 保留 3D 按需载入与静态阅读入口。构建时 Vite 对三维主包给出体积提醒，约 1.65 MB，gzip 后约 554 kB。设备的模型解码、着色器准备和网络速度都会影响首入等待。没有用模拟器帧率推算手机性能。
