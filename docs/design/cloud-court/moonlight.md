# 东榭见月

东榭坐榻朝着日轮台。沿这道视线抬头，晚十点的月亮在日轮上方，略偏北。过桥后回望，灯火还在屋檐下面。沿水庭向北看，天枢到摇光斜在正厅右上方。

## 取景

南宋马麟的[《松下高士图》](https://www.metmuseum.org/art/collection/search/36055)把树、人和遥不可及的月亮放在同一开口里。这里让茶榭的檐口、松枝和月轮形成远近三层。法若真的[《云山图》](https://www.metmuseum.org/art/collection/search/75745)用云气断开山脚。沿这个思路，山居保留原作的远峰与二十公里的视差尺度，用一层薄岚分开峰腰和山脚。再往下，两层云以不同风速从崖下经过。

| 复拍位置 | 观察方向 | 细节 |
| --- | --- | --- |
| 南桥中线，站姿 | 向北，抬眼约 15° 后转向东北 | 屋脊上空从霞光转入蓝灰，向上能认出北斗 |
| 东榭坐榻 | 向东偏北约 6° | 坐姿望日轮。夜里 22 时月心仰角约 19.8°，初一前后几乎不可见 |
| 日轮台东侧 | 从山巅往下压视线 | 云层之间有视差，崖脚的雾色随远处云海变化 |
| 西侧山亭 | 回望庭院，再向西南转身 | 暮色中迎光的岩棱转暖，门内仍有一层从纸窗透出的光 |

## 日期与时辰

自动档读取访客的本地时钟。手动选晨、昼、暮、夜只改山中的时辰，月相始终按真实时刻计算。切换时沿短弧过渡。入夜后，水庭朝东北的天空偶尔会有流星划过。系统设置减少动态效果时，时辰直接切换，云停在原处。

月相取日月视黄经差的近似值。太阳使用[美国海军天文台的简化公式](https://aa.usno.navy.mil/faq/sun_approx)，月亮采用[《天文年历》D22 的短级数](https://www.astrogreg.com/lowprecisionmoonposition.html)。月面由球面法线和日照方向相乘得到明暗边界，向暗面留少量[地照](https://science.nasa.gov/moon/moon-phases/)。月海纹理由程序绘制。为让人坐在茶榭也看得清，月亮的方向、高度和视直径按山居构图安排。北斗七星按[赤经与赤纬](https://mizar.uwb.edu.pl/sum/star.html)投影，其余星点按固定种子疏密铺开。这里不推算观测者所在经纬度的天体位置、月出或月落。

## 实现与复验

- [天时计算](../../../src/scripts/mountain-world/celestial-cycle.ts)独立于渲染。夜色影响平行光、室内面光源、环境反射、纸窗与灯罩、叶片透光、水中倒影和崖雾。阴影相机横向覆盖 66 米，以 (1, 0, 6) 为中心缓存阴影。移动主光达到约 0.24° 时重新采样。
- [天空着色](../../../src/scripts/mountain-world/sky-effects.ts)沿用本地全景和穹顶原画。[Guerrilla 的云层研究](https://www.guerrilla-games.com/read/the-real-time-volumetric-cloudscapes-of-horizon-zero-dawn)给了分层处理积云和高空薄云的思路。这里用两张随密度起伏的网格表现近处云海，采样向光侧的相邻密度估算云缘亮度。薄岚与月面共用原有云层噪声，不增加网络请求。采用 [Three.js 的线性工作空间](https://threejs.org/manual/pages/color-management.html)，后处理在原有输出通道统一映射亮度。
- 在仓库根目录运行 `node --experimental-strip-types --test tests/world-celestial.test.mjs`，对照[2026 年 12 月的四个主月相时刻](https://aa.usno.navy.mil/calculated/moon/phases?date=2026-12-01&format=p&nump=4)，检查跨夜切换，并按每五分钟一个时刻投影西亭、正厅、日轮和入口的上下轮廓。
