import type { AiAppItem, AiInferenceItem, AiModelItem } from './types'

/**
 * 演示态种子数据：用于内部演示的模拟内容，不代表真实 AI 能力或现场效能。
 * 时间基准统一为北京时间，来源标识沿用多源信息融合方案口径。
 */

export const AI_APP_SEED: AiAppItem[] = [
  {
    id: 'ai-app-01',
    appCode: 'AI-FUSE-01',
    appName: '多源融合目标识别',
    category: '目标识别',
    stage: '发现',
    modelId: 'ai-model-01',
    modelName: '多源航迹融合识别模型',
    inputContract: '雷达点迹 / 无线侦测 / 光电框选 / ADS-B，含来源标识与北京时间',
    outputConclusion: '目标属性、型号推断、识别置信度',
    confidence: 96.4,
    invokeCount: 1286,
    lastInvokedAt: '2026-12-23 09:42:18',
    version: 'V2.3.1',
    status: '运行中',
    description:
      '对雷达、无线侦测、光电与 ADS-B 多源观测做时空对齐与航迹关联，输出统一目标身份与型号推断。',
    capabilityPoints: ['多源时空对齐', '航迹关联去重', '型号特征比对', '来源可信度加权']
  },
  {
    id: 'ai-app-02',
    appCode: 'AI-TRAJ-02',
    appName: '航迹与意图预测',
    category: '航迹预测',
    stage: '发现',
    modelId: 'ai-model-02',
    modelName: '航迹意图预测模型',
    inputContract: '连续航迹序列、速度/高度/航向、防区区域图层',
    outputConclusion: '未来 30s 预测航迹、侵入概率、意图标签',
    confidence: 92.7,
    invokeCount: 964,
    lastInvokedAt: '2026-12-23 09:41:52',
    version: 'V1.8.0',
    status: '运行中',
    description: '基于历史航迹与防区区划，预测目标后续飞行趋势与可能意图，提前给出侵入预警。',
    capabilityPoints: ['短时航迹外推', '区域侵入判定', '异常机动识别', '意图标签生成']
  },
  {
    id: 'ai-app-03',
    appCode: 'AI-RISK-03',
    appName: '威胁等级智能评估',
    category: '威胁研判',
    stage: '评估',
    modelId: 'ai-model-03',
    modelName: '威胁等级评估模型',
    inputContract: '目标属性、区域类型、名单类型、蜂群机数、时间语义',
    outputConclusion: '五档威胁等级、判级依据、证据链',
    confidence: 94.1,
    invokeCount: 1108,
    lastInvokedAt: '2026-12-23 09:40:36',
    version: 'V3.0.2',
    status: '运行中',
    description: '在规则判级基础上融合多维特征给出智能研判结论，并输出可追溯的判级依据与证据链。',
    capabilityPoints: ['多维特征融合', '规则-模型联合判级', '判级依据生成', '证据链追溯']
  },
  {
    id: 'ai-app-04',
    appCode: 'AI-SWARM-04',
    appName: '蜂群目标识别',
    category: '蜂群识别',
    stage: '评估',
    modelId: 'ai-model-04',
    modelName: '蜂群编队识别模型',
    inputContract: '同时探测机数、空间分布、协同机动特征',
    outputConclusion: '蜂群判定、编队规模、协同度评分',
    confidence: 90.8,
    invokeCount: 376,
    lastInvokedAt: '2026-12-22 21:16:04',
    version: 'V1.4.0',
    status: '运行中',
    description: '识别多机协同编队与蜂群特征，辅助选择激光/高功率微波类处置预案。',
    capabilityPoints: ['编队聚类', '协同机动检测', '规模估计', '处置模式建议']
  },
  {
    id: 'ai-app-05',
    appCode: 'AI-EO-05',
    appName: '光电图像智能复核',
    category: '图像复核',
    stage: '评估',
    modelId: 'ai-model-05',
    modelName: '低空目标图像复核模型',
    inputContract: '光电视频帧、可见光/红外截图、目标框坐标',
    outputConclusion: '目标类别、外形特征、复核置信度',
    confidence: 93.5,
    invokeCount: 742,
    lastInvokedAt: '2026-12-23 09:38:11',
    version: 'V2.1.3',
    status: '运行中',
    description: '对光电跟踪画面做目标检测与外形复核，降低雷达/无线侦测虚警。',
    capabilityPoints: ['小目标检测', '外形特征比对', '虚警抑制', '截图证据归档']
  },
  {
    id: 'ai-app-06',
    appCode: 'AI-PLAN-06',
    appName: '处置预案智能推荐',
    category: '预案推荐',
    stage: '处置',
    modelId: 'ai-model-06',
    modelName: '预案匹配推荐模型',
    inputContract: '威胁等级、区域类型、气象、设备可用状态、历史处置效果',
    outputConclusion: '推荐预案排序、匹配度、推荐理由',
    confidence: 91.2,
    invokeCount: 528,
    lastInvokedAt: '2026-12-23 09:36:47',
    version: 'V1.6.1',
    status: '运行中',
    description: '结合态势与设备状态推荐处置预案，输出匹配度与理由，由指挥员人工确认后执行。',
    capabilityPoints: ['预案特征匹配', '设备可用性校验', '历史效果回放', '人工确认闭环']
  },
  {
    id: 'ai-app-07',
    appCode: 'AI-REPORT-07',
    appName: '事件复盘摘要生成',
    category: '复盘摘要',
    stage: '结束',
    modelId: 'ai-model-01',
    modelName: '多源航迹融合识别模型',
    inputContract: '事件过程记录、航迹、告警、处置回执、复核结论',
    outputConclusion: '事件摘要、关键时间线、处置成效与改进建议',
    confidence: 89.6,
    invokeCount: 214,
    lastInvokedAt: '2026-12-22 18:05:22',
    version: 'V1.2.0',
    status: '已停用',
    description: '归档阶段自动整理事件过程与处置成效，生成复盘摘要供人工修订。',
    capabilityPoints: ['过程归纳', '关键节点抽取', '成效对比', '改进建议生成']
  }
]

export const AI_MODEL_SEED: AiModelItem[] = [
  {
    id: 'ai-model-01',
    modelCode: 'MDL-FUSE-001',
    modelName: '多源航迹融合识别模型',
    modelType: '融合识别',
    version: 'V2.3.1',
    inputContract: 'pos / v / h / θ / t，来源标识、时间语义、缺失降级标记',
    outputContract: '统一航迹 ID、目标属性、型号推断、识别置信度',
    accuracy: 96.8,
    recall: 94.3,
    latencyMs: 86,
    relatedAppIds: ['ai-app-01', 'ai-app-07'],
    status: '运行中',
    updatedAt: '2026-12-20 14:22:10',
    description: '面向雷达、无线侦测、光电、ADS-B 的时空对齐与航迹关联，量纲与时间语义按来源标注。'
  },
  {
    id: 'ai-model-02',
    modelCode: 'MDL-TRAJ-002',
    modelName: '航迹意图预测模型',
    modelType: '时序预测',
    version: 'V1.8.0',
    inputContract: '连续航迹序列（≥10 点）、区域图层、气象条件',
    outputContract: '30s 预测航迹、侵入概率、意图标签',
    accuracy: 93.1,
    recall: 90.6,
    latencyMs: 124,
    relatedAppIds: ['ai-app-02'],
    status: '运行中',
    updatedAt: '2026-12-18 10:05:44',
    description: '基于时序航迹与防区区划的短时外推，输出侵入概率与意图类别。'
  },
  {
    id: 'ai-model-03',
    modelCode: 'MDL-RISK-003',
    modelName: '威胁等级评估模型',
    modelType: '等级评估',
    version: 'V3.0.2',
    inputContract: '目标属性、区域类型、名单类型、蜂群机数、证据状态',
    outputContract: '超高危 / 高危 / 中危 / 低危 / 无危，判级依据与证据链',
    accuracy: 94.7,
    recall: 93.9,
    latencyMs: 72,
    relatedAppIds: ['ai-app-03'],
    status: '运行中',
    updatedAt: '2026-12-21 16:38:02',
    description: '固定计算链与多维特征融合联合判级，段落与公式出处见技术交底书。'
  },
  {
    id: 'ai-model-04',
    modelCode: 'MDL-SWARM-004',
    modelName: '蜂群编队识别模型',
    modelType: '聚类识别',
    version: 'V1.4.0',
    inputContract: '多目标空间分布、速度一致性、协同机动特征',
    outputContract: '蜂群判定、编队规模、协同度评分',
    accuracy: 91.4,
    recall: 89.2,
    latencyMs: 98,
    relatedAppIds: ['ai-app-04'],
    status: '运行中',
    updatedAt: '2026-12-15 09:12:31',
    description: '多机协同编队聚类，供蜂群维度威胁判级与处置模式选择。'
  },
  {
    id: 'ai-model-05',
    modelCode: 'MDL-EO-005',
    modelName: '低空目标图像复核模型',
    modelType: '图像识别',
    version: 'V2.1.3',
    inputContract: '可见光 / 红外帧、目标框坐标、光电设备标识',
    outputContract: '目标类别、外形特征、复核置信度、截图证据',
    accuracy: 94.2,
    recall: 92.1,
    latencyMs: 156,
    relatedAppIds: ['ai-app-05'],
    status: '运行中',
    updatedAt: '2026-12-19 11:47:19',
    description: '小目标检测与外形特征比对，用于抑制虚警并归档图像证据。'
  },
  {
    id: 'ai-model-06',
    modelCode: 'MDL-PLAN-006',
    modelName: '预案匹配推荐模型',
    modelType: '策略推荐',
    version: 'V1.6.1',
    inputContract: '威胁等级、区域类型、气象、设备可用性、历史处置回执',
    outputContract: '预案排序、匹配度、推荐理由、人工确认标记',
    accuracy: 92.0,
    recall: 90.4,
    latencyMs: 64,
    relatedAppIds: ['ai-app-06'],
    status: '运行中',
    updatedAt: '2026-12-17 15:30:08',
    description: '结合态势与资源状态推荐预案，结论须经指挥员人工确认后触发。'
  }
]

function evidence(items: [string, string, string][]): AiInferenceItem['evidence'] {
  return items.map(([label, value, source]) => ({ label, value, source }))
}

export const AI_INFERENCE_SEED: AiInferenceItem[] = [
  {
    id: 'ai-inf-0001',
    inferredAt: '2026-12-23 09:42:18',
    eventId: 'EVT-20261223-0031',
    targetId: 'UAV-20261223-0031',
    appId: 'ai-app-01',
    appName: '多源融合目标识别',
    modelName: '多源航迹融合识别模型',
    inputSummary: '雷达 R-01 点迹 / 无线侦测 W-02 / 光电 EO-03 框选，北京时间已对齐',
    conclusion: '识别为小型多旋翼无人机，型号推断为 Mavic 3 系列，与白名单库不匹配',
    confidence: 97.2,
    latencyMs: 82,
    evidence: evidence([
      ['雷达点迹', 'R-01 · 距离 1.24 km · 高度 86 m', '雷达 R-01'],
      ['无线侦测', 'W-02 · 2.4 GHz 遥控链路 · 帧特征匹配', '无线侦测 W-02'],
      ['光电复核', 'EO-03 · 旋翼外形特征命中', '光电 EO-03'],
      ['名单比对', '识别码未命中白名单', '黑白名单库']
    ]),
    reviewStatus: '已确认',
    reviewer: '值班指挥员',
    reviewedAt: '2026-12-23 09:43:02'
  },
  {
    id: 'ai-inf-0002',
    inferredAt: '2026-12-23 09:41:52',
    eventId: 'EVT-20261223-0031',
    targetId: 'UAV-20261223-0031',
    appId: 'ai-app-02',
    appName: '航迹与意图预测',
    modelName: '航迹意图预测模型',
    inputSummary: '连续航迹 18 点，速度 12.4 m/s，航向 317°，核岛方向',
    conclusion: '预测 30s 后进入核岛识别处置区，侵入概率 0.87，意图标签：抵近侦察',
    confidence: 93.6,
    latencyMs: 118,
    evidence: evidence([
      ['航迹外推', '30s 预测点进入识别处置区(70)', '区域管理'],
      ['机动特征', '持续小角度修正、无明显规避', '航迹序列'],
      ['区域语义', '核岛方向、优先级 90', '区域管理']
    ]),
    reviewStatus: '待复核'
  },
  {
    id: 'ai-inf-0003',
    inferredAt: '2026-12-23 09:40:36',
    eventId: 'EVT-20261223-0031',
    targetId: 'UAV-20261223-0031',
    appId: 'ai-app-03',
    appName: '威胁等级智能评估',
    modelName: '威胁等级评估模型',
    inputSummary: '目标属性 + 区域类型（识别处置区）+ 名单类型（未知）+ 单机',
    conclusion: '智能研判结论：高危；建议与规则判级结果一致，判级依据完整',
    confidence: 95.1,
    latencyMs: 69,
    evidence: evidence([
      ['属性风险函数', '9 个函数族加权得分 0.78', '威胁等级评估模型'],
      ['区域类型', '识别处置区 · 优先级 70', '区域管理'],
      ['名单类型', '未知目标，未命中白名单', '黑白名单库'],
      ['时间语义', '按来源标注，北京时间已对齐', '数据契约']
    ]),
    reviewStatus: '已确认',
    reviewer: '值班指挥员',
    reviewedAt: '2026-12-23 09:44:11'
  },
  {
    id: 'ai-inf-0004',
    inferredAt: '2026-12-23 09:38:11',
    eventId: 'EVT-20261223-0031',
    targetId: 'UAV-20261223-0031',
    appId: 'ai-app-05',
    appName: '光电图像智能复核',
    modelName: '低空目标图像复核模型',
    inputSummary: 'EO-03 可见光帧 12 张 + 红外帧 6 张',
    conclusion: '复核为小型多旋翼，外形特征与型号推断一致，非鸟类虚警',
    confidence: 94.3,
    latencyMs: 148,
    evidence: evidence([
      ['小目标检测', '12/12 帧稳定检出', '光电 EO-03'],
      ['外形比对', '旋翼布局与 Mavic 3 系列一致', '图像特征库']
    ]),
    reviewStatus: '已确认',
    reviewer: '值班指挥员',
    reviewedAt: '2026-12-23 09:39:20'
  },
  {
    id: 'ai-inf-0005',
    inferredAt: '2026-12-23 09:36:47',
    eventId: 'EVT-20261223-0031',
    targetId: 'UAV-20261223-0031',
    appId: 'ai-app-06',
    appName: '处置预案智能推荐',
    modelName: '预案匹配推荐模型',
    inputSummary: '高危 / 识别处置区 / 晴 / 无线电驱离设备可用',
    conclusion: '推荐「高危目标无线电驱离预案」，匹配度 0.91，次选「察打一体联动处置」',
    confidence: 91.8,
    latencyMs: 61,
    evidence: evidence([
      ['威胁等级', '高危', '威胁评估'],
      ['设备可用性', '驱离设备 D-02 在线', '设备运行监控'],
      ['历史效果', '同类场景 23 次，成功率 0.87', '历史事件']
    ]),
    reviewStatus: '待复核'
  },
  {
    id: 'ai-inf-0006',
    inferredAt: '2026-12-22 21:16:04',
    eventId: 'EVT-20261222-0028',
    targetId: 'UAV-20261222-0028',
    appId: 'ai-app-04',
    appName: '蜂群目标识别',
    modelName: '蜂群编队识别模型',
    inputSummary: '同时探测 4 机，间距 18–35 m，速度一致性 0.93',
    conclusion: '判定为协同蜂群，编队规模 4，协同度 0.89，建议关联激光/高功率微波预案',
    confidence: 92.4,
    latencyMs: 95,
    evidence: evidence([
      ['编队聚类', '4 机同一簇，间距稳定', '雷达 R-01'],
      ['协同机动', '速度一致性 0.93、航向同步', '航迹序列'],
      ['蜂群维度', '同时探测机数 ≥ 3', '威胁评估规则']
    ]),
    reviewStatus: '已确认',
    reviewer: '值班指挥员',
    reviewedAt: '2026-12-22 21:18:37'
  },
  {
    id: 'ai-inf-0007',
    inferredAt: '2026-12-22 18:05:22',
    eventId: 'EVT-20261222-0026',
    targetId: 'UAV-20261222-0026',
    appId: 'ai-app-07',
    appName: '事件复盘摘要生成',
    modelName: '多源航迹融合识别模型',
    inputSummary: '事件过程记录 14 节点、航迹 132 点、处置回执 3 条',
    conclusion: '生成复盘摘要：发现至处置结束 4 分 12 秒，处置链路无中断，建议优化光电接力时机',
    confidence: 89.9,
    latencyMs: 210,
    evidence: evidence([
      ['过程归纳', '14 个过程节点归并 5 阶段', '事件过程记录'],
      ['成效对比', '处置回执 3/3 成功', '历史事件']
    ]),
    reviewStatus: '已确认',
    reviewer: '值班指挥员',
    reviewedAt: '2026-12-22 18:09:05'
  },
  {
    id: 'ai-inf-0008',
    inferredAt: '2026-12-22 16:33:08',
    eventId: 'EVT-20261222-0024',
    targetId: 'UAV-20261222-0024',
    appId: 'ai-app-01',
    appName: '多源融合目标识别',
    modelName: '多源航迹融合识别模型',
    inputSummary: '雷达 R-02 / 无线侦测 W-01 / ADS-B 广播',
    conclusion: '识别为合作目标，ADS-B 与白名单一致，建议降级为无危',
    confidence: 96.1,
    latencyMs: 78,
    evidence: evidence([
      ['ADS-B', '广播识别码命中白名单', 'ADS-B 接收'],
      ['雷达点迹', 'R-02 · 航迹稳定', '雷达 R-02']
    ]),
    reviewStatus: '已驳回',
    reviewer: '值班指挥员',
    reviewedAt: '2026-12-22 16:35:41'
  },
  {
    id: 'ai-inf-0009',
    inferredAt: '2026-12-22 14:20:51',
    eventId: 'EVT-20261222-0022',
    targetId: 'UAV-20261222-0022',
    appId: 'ai-app-02',
    appName: '航迹与意图预测',
    modelName: '航迹意图预测模型',
    inputSummary: '连续航迹 24 点，速度 8.9 m/s，预警区边缘绕飞',
    conclusion: '预测沿预警区边界绕飞，侵入概率 0.21，意图标签：巡航测绘',
    confidence: 88.7,
    latencyMs: 132,
    evidence: evidence([
      ['航迹外推', '30s 预测点仍在预警区外', '区域管理'],
      ['机动特征', '等速圆周修正', '航迹序列']
    ]),
    reviewStatus: '已确认',
    reviewer: '值班指挥员',
    reviewedAt: '2026-12-22 14:22:10'
  },
  {
    id: 'ai-inf-0010',
    inferredAt: '2026-12-22 11:07:33',
    eventId: 'EVT-20261222-0019',
    targetId: 'UAV-20261222-0019',
    appId: 'ai-app-03',
    appName: '威胁等级智能评估',
    modelName: '威胁等级评估模型',
    inputSummary: '目标属性 + 外围监测区 + 名单类型（黑名単）+ 单机',
    conclusion: '智能研判结论：超高危；黑名单命中且接近识别处置区',
    confidence: 96.6,
    latencyMs: 71,
    evidence: evidence([
      ['名单类型', '黑名单目标命中', '黑白名单库'],
      ['区域类型', '外围监测区 → 识别处置区方向', '区域管理']
    ]),
    reviewStatus: '已确认',
    reviewer: '值班指挥员',
    reviewedAt: '2026-12-22 11:09:18'
  },
  {
    id: 'ai-inf-0011',
    inferredAt: '2026-12-21 20:44:16',
    eventId: 'EVT-20261221-0017',
    targetId: 'UAV-20261221-0017',
    appId: 'ai-app-05',
    appName: '光电图像智能复核',
    modelName: '低空目标图像复核模型',
    inputSummary: 'EO-01 红外帧 8 张',
    conclusion: '复核为鸟类目标，判定雷达虚警，建议关闭该航迹告警',
    confidence: 90.2,
    latencyMs: 162,
    evidence: evidence([
      ['外形比对', '翼型特征与鸟类样本一致', '图像特征库'],
      ['运动特征', '扑翼周期性明显', '光电 EO-01']
    ]),
    reviewStatus: '已确认',
    reviewer: '值班指挥员',
    reviewedAt: '2026-12-21 20:46:03'
  },
  {
    id: 'ai-inf-0012',
    inferredAt: '2026-12-21 15:12:40',
    eventId: 'EVT-20261221-0014',
    targetId: 'UAV-20261221-0014',
    appId: 'ai-app-06',
    appName: '处置预案智能推荐',
    modelName: '预案匹配推荐模型',
    inputSummary: '中危 / 预警区 / 小雨 / 驱离设备可用',
    conclusion: '推荐「中危目标驱离预案」，匹配度 0.84，建议人工确认气象影响',
    confidence: 87.9,
    latencyMs: 66,
    evidence: evidence([
      ['气象条件', '小雨，光电复核权重下调', '气象接口'],
      ['设备可用性', '驱离设备 D-01 在线', '设备运行监控']
    ]),
    reviewStatus: '待复核'
  }
]
