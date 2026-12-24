import type { AiEvidenceItem } from './types'

/**
 * 演示态「研判场景」预设：按应用给出可选择的输入上下文。
 * 场景不只是备注，会决定本次试运行的输入摘要、结论、置信度与证据链。
 */

export interface AiScenarioPreset {
  id: string
  label: string
  inputSummary: string
  conclusion: string
  confidence: number
  evidence: AiEvidenceItem[]
}

function ev(items: [string, string, string][]): AiEvidenceItem[] {
  return items.map(([label, value, source]) => ({ label, value, source }))
}

export const AI_SCENARIO_PRESETS: Record<string, AiScenarioPreset[]> = {
  'ai-app-01': [
    {
      id: 'fuse-approach',
      label: '核岛方向抵近 · 多源齐备',
      inputSummary: '雷达 R-01 点迹 / 无线侦测 W-02 / 光电 EO-03 框选，北京时间已对齐',
      conclusion: '识别为小型多旋翼无人机，型号推断 Mavic 3 系列，与白名单库不匹配',
      confidence: 97.2,
      evidence: ev([
        ['雷达点迹', 'R-01 · 距离 1.24 km · 高度 86 m', '雷达 R-01'],
        ['无线侦测', 'W-02 · 2.4 GHz 遥控链路 · 帧特征匹配', '无线侦测 W-02'],
        ['光电复核', 'EO-03 · 旋翼外形特征命中', '光电 EO-03'],
        ['名单比对', '识别码未命中白名单', '黑白名单库']
      ])
    },
    {
      id: 'fuse-cooperative',
      label: '合作目标校验 · ADS-B 命中',
      inputSummary: '雷达 R-02 / ADS-B 广播 / 白名单库，合作目标标识已标注',
      conclusion: '识别为合作目标，ADS-B 与白名单一致，建议降级为无危',
      confidence: 96.1,
      evidence: ev([
        ['ADS-B', '广播识别码命中白名单', 'ADS-B 接收'],
        ['雷达点迹', 'R-02 · 航迹稳定', '雷达 R-02'],
        ['名单比对', '合作目标标识一致', '黑白名单库']
      ])
    },
    {
      id: 'fuse-swarm',
      label: '多目标关联 · 4 机编队',
      inputSummary: '雷达 R-01 点迹群 / 无线侦测 W-02 多链路 / 光电 EO-03 多目标框选',
      conclusion: '多源观测关联出 4 个独立目标，航迹簇间距稳定，均未命中白名单',
      confidence: 95.4,
      evidence: ev([
        ['点迹聚类', 'R-01 点迹群分为 4 条稳定航迹', '雷达 R-01'],
        ['多链路侦测', 'W-02 同时捕获 4 条遥控链路', '无线侦测 W-02'],
        ['名单比对', '4 个目标均未命中白名单', '黑白名单库']
      ])
    },
    {
      id: 'fuse-degraded',
      label: '观测源缺失 · 降级识别',
      inputSummary: '仅雷达 R-01 点迹，光电与无线侦测离线，缺失降级标记已置位',
      conclusion: '雷达单源识别为疑似小型多旋翼，型号推断置信度下调，建议派光电复核',
      confidence: 88.4,
      evidence: ev([
        ['单源观测', '仅 R-01 点迹可用', '雷达 R-01'],
        ['缺失降级', '光电 EO-03 / 无线侦测 W-02 离线', '数据契约'],
        ['置信度策略', '多源加权降级为单源基线', '多源航迹融合识别模型']
      ])
    }
  ],
  'ai-app-02': [
    {
      id: 'traj-intrusion',
      label: '核岛方向抵近 · 侵入预警',
      inputSummary: '连续航迹 18 点，速度 12.4 m/s，航向 317°，核岛方向',
      conclusion: '预测 30s 后进入核岛识别处置区，侵入概率 0.87，意图标签：抵近侦察',
      confidence: 93.6,
      evidence: ev([
        ['航迹外推', '30s 预测点进入识别处置区(70)', '区域管理'],
        ['机动特征', '持续小角度修正、无明显规避', '航迹序列'],
        ['区域语义', '核岛方向、优先级 90', '区域管理']
      ])
    },
    {
      id: 'traj-loiter',
      label: '预警区边界绕飞 · 低风险',
      inputSummary: '连续航迹 24 点，速度 8.9 m/s，预警区边缘绕飞',
      conclusion: '预测沿预警区边界绕飞，侵入概率 0.21，意图标签：巡航测绘',
      confidence: 88.7,
      evidence: ev([
        ['航迹外推', '30s 预测点仍在预警区外', '区域管理'],
        ['机动特征', '等速圆周修正', '航迹序列']
      ])
    },
    {
      id: 'traj-abnormal',
      label: '异常机动 · 意图不明',
      inputSummary: '连续航迹 12 点，速度突变 6.8→15.2 m/s，多次大角度修正',
      conclusion: '检测到异常机动，预测航迹不稳定，侵入概率 0.62，意图标签：规避侦察',
      confidence: 85.3,
      evidence: ev([
        ['机动特征', '速度突变与航向大角度修正', '航迹序列'],
        ['外推置信', '预测区间发散，置信度下调', '航迹意图预测模型']
      ])
    }
  ],
  'ai-app-03': [
    {
      id: 'risk-high',
      label: '识别处置区 · 未知目标',
      inputSummary: '目标属性 + 识别处置区 + 名单类型未知 + 单机',
      conclusion: '智能研判结论：高危；与规则判级一致，判级依据完整可追溯',
      confidence: 95.1,
      evidence: ev([
        ['属性风险函数', '9 个函数族加权得分 0.78', '威胁等级评估模型'],
        ['区域类型', '识别处置区 · 优先级 70', '区域管理'],
        ['名单类型', '未知目标，未命中白名单', '黑白名单库'],
        ['时间语义', '按来源标注，北京时间已对齐', '数据契约']
      ])
    },
    {
      id: 'risk-critical',
      label: '黑名单目标 · 接近核心区',
      inputSummary: '目标属性 + 外围监测区→识别处置区方向 + 黑名单命中 + 单机',
      conclusion: '智能研判结论：超高危；黑名单命中且接近识别处置区',
      confidence: 96.6,
      evidence: ev([
        ['名单类型', '黑名单目标命中', '黑白名单库'],
        ['区域类型', '外围监测区 → 识别处置区方向', '区域管理']
      ])
    },
    {
      id: 'risk-false-alarm',
      label: '光电复核虚警 · 建议关闭告警',
      inputSummary: '目标属性 + 外围监测区 + 光电复核为鸟类目标 + 单机',
      conclusion: '智能研判结论：无危；光电复核判定为虚警，建议关闭该航迹告警、不触发处置',
      confidence: 92.6,
      evidence: ev([
        ['复核结论', '光电复核为鸟类目标，排除多旋翼', '低空目标图像复核模型'],
        ['虚警处置', '建议关闭该航迹告警并归档复核依据', '威胁等级评估模型'],
        ['区域类型', '外围监测区，未进入识别处置区', '区域管理']
      ])
    },
    {
      id: 'risk-none',
      label: '白名单合作目标 · 建议不处置',
      inputSummary: '目标属性 + 外围监测区 + 白名单命中 + 单机',
      conclusion: '智能研判结论：无危；合作目标与白名单一致，建议不触发处置',
      confidence: 94.8,
      evidence: ev([
        ['名单类型', '白名单合作目标命中', '黑白名单库'],
        ['区域类型', '外围监测区', '区域管理']
      ])
    }
  ],
  'ai-app-04': [
    {
      id: 'swarm-4',
      label: '4 机协同编队',
      inputSummary: '同时探测 4 机，间距 18–35 m，速度一致性 0.93',
      conclusion: '判定为协同蜂群，编队规模 4，协同度 0.89，建议关联激光/高功率微波预案',
      confidence: 92.4,
      evidence: ev([
        ['编队聚类', '4 机同一簇，间距稳定', '雷达 R-01'],
        ['协同机动', '速度一致性 0.93、航向同步', '航迹序列'],
        ['蜂群维度', '同时探测机数 ≥ 3', '威胁评估规则']
      ])
    },
    {
      id: 'swarm-discrete',
      label: '离散多目标 · 非协同',
      inputSummary: '同时探测 3 机，间距 120–260 m，航向分散',
      conclusion: '判定为离散多目标，未构成协同编队，建议按单机分别判级',
      confidence: 89.7,
      evidence: ev([
        ['编队聚类', '3 机分属不同簇', '雷达 R-01'],
        ['协同机动', '航向分散、速度不一致', '航迹序列']
      ])
    },
    {
      id: 'swarm-8',
      label: '密集蜂群 · 8 机',
      inputSummary: '同时探测 8 机，间距 12–28 m，速度一致性 0.96',
      conclusion: '判定为高密度协同蜂群，编队规模 8，协同度 0.94，建议提升处置等级',
      confidence: 93.8,
      evidence: ev([
        ['编队聚类', '8 机同一簇，间距 12–28 m', '雷达 R-01'],
        ['协同机动', '速度一致性 0.96', '航迹序列'],
        ['处置建议', '建议切换面杀伤处置模式', '预案匹配推荐模型']
      ])
    }
  ],
  'ai-app-05': [
    {
      id: 'eo-uav',
      label: '多旋翼复核 · 排除虚警',
      inputSummary: 'EO-03 可见光帧 12 张 + 红外帧 6 张',
      conclusion: '复核为小型多旋翼，外形特征与型号推断一致，非鸟类虚警',
      confidence: 94.3,
      evidence: ev([
        ['小目标检测', '12/12 帧稳定检出', '光电 EO-03'],
        ['外形比对', '旋翼布局与 Mavic 3 系列一致', '图像特征库']
      ])
    },
    {
      id: 'eo-bird',
      label: '鸟类目标 · 判定雷达虚警',
      inputSummary: 'EO-01 红外帧 8 张，扑翼周期性明显',
      conclusion: '复核为鸟类目标，判定雷达虚警，建议关闭该航迹告警',
      confidence: 90.2,
      evidence: ev([
        ['外形比对', '翼型特征与鸟类样本一致', '图像特征库'],
        ['运动特征', '扑翼周期性明显', '光电 EO-01']
      ])
    },
    {
      id: 'eo-weak',
      label: '夜间红外 · 弱特征待定',
      inputSummary: 'EO-02 红外帧 6 张，目标占比 < 12px，小雨',
      conclusion: '红外特征不足，目标类别待定，建议保持告警并补充可见光复核',
      confidence: 86.5,
      evidence: ev([
        ['小目标检测', '6 帧中 2 帧弱检出', '光电 EO-02'],
        ['气象影响', '小雨，红外对比度下降', '气象接口']
      ])
    }
  ],
  'ai-app-06': [
    {
      id: 'plan-drive',
      label: '高危区 · 无线电驱离',
      inputSummary: '高危 / 识别处置区 / 晴 / 无线电驱离设备可用',
      conclusion: '推荐「高危目标无线电驱离预案」，匹配度 0.91，次选「察打一体联动处置」',
      confidence: 91.8,
      evidence: ev([
        ['威胁等级', '高危', '威胁评估'],
        ['设备可用性', '驱离设备 D-02 在线', '设备运行监控'],
        ['历史效果', '同类场景 23 次，成功率 0.87', '历史事件']
      ])
    },
    {
      id: 'plan-rain',
      label: '中危 · 小雨气象',
      inputSummary: '中危 / 预警区 / 小雨 / 驱离设备可用',
      conclusion: '推荐「中危目标驱离预案」，匹配度 0.84，建议人工确认气象影响',
      confidence: 87.9,
      evidence: ev([
        ['气象条件', '小雨，光电复核权重下调', '气象接口'],
        ['设备可用性', '驱离设备 D-01 在线', '设备运行监控']
      ])
    },
    {
      id: 'plan-backup',
      label: '主设备离线 · 备用切换',
      inputSummary: '高危 / 识别处置区 / 晴 / 主驱离设备离线，备用设备 D-03 在线',
      conclusion: '推荐切换备用设备 D-03 执行驱离，匹配度 0.78，需人工确认设备切换',
      confidence: 85.6,
      evidence: ev([
        ['设备可用性', 'D-02 离线，D-03 在线', '设备运行监控'],
        ['设备切换', '切换后推理耗时上浮 18 ms', '预案匹配推荐模型']
      ])
    }
  ],
  'ai-app-07': [
    {
      id: 'report-normal',
      label: '常规处置闭环复盘',
      inputSummary: '事件过程记录 14 节点、航迹 132 点、处置回执 3 条',
      conclusion: '生成复盘摘要：发现至处置结束 4 分 12 秒，处置链路无中断，建议优化光电接力时机',
      confidence: 89.9,
      evidence: ev([
        ['过程归纳', '14 个过程节点归并 5 阶段', '事件过程记录'],
        ['成效对比', '处置回执 3/3 成功', '历史事件']
      ])
    },
    {
      id: 'report-interrupt',
      label: '处置链路中断复盘',
      inputSummary: '事件过程记录 9 节点、航迹 76 点、处置回执 1 条含超时',
      conclusion: '生成复盘摘要：光电接力中断 1 次导致处置延迟 38 秒，建议补充设备热备',
      confidence: 88.1,
      evidence: ev([
        ['链路中断', '光电接力超时 38 秒', '事件过程记录'],
        ['改进建议', '建议部署热备设备', '预案匹配推荐模型']
      ])
    },
    {
      id: 'report-multi',
      label: '多目标并发事件复盘',
      inputSummary: '事件过程记录 22 节点、3 条目标航迹、处置回执 5 条',
      conclusion: '生成复盘摘要：3 目标并发处置，资源调度存在冲突，建议优化预案优先级队列',
      confidence: 87.4,
      evidence: ev([
        ['并发冲突', '3 目标争用同一驱离设备', '事件过程记录'],
        ['成效对比', '处置回执 4/5 成功', '历史事件']
      ])
    }
  ]
}

export const AI_CUSTOM_SCENARIO_ID = '__custom__'

export function aiScenarioOptions(appId: string): { label: string; value: string }[] {
  const presets = AI_SCENARIO_PRESETS[appId] || []
  return [
    ...presets.map((item) => ({ label: item.label, value: item.id })),
    { label: '自定义场景（手工填写上下文）', value: AI_CUSTOM_SCENARIO_ID }
  ]
}

export function getAiScenarioPreset(
  appId: string,
  scenarioId?: string
): AiScenarioPreset | undefined {
  if (!scenarioId || scenarioId === AI_CUSTOM_SCENARIO_ID) return undefined
  return (AI_SCENARIO_PRESETS[appId] || []).find((item) => item.id === scenarioId)
}
