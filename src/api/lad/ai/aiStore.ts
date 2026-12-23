import { AI_APP_SEED, AI_INFERENCE_SEED, AI_MODEL_SEED } from './aiSeed'
import { getAiScenarioPreset } from './aiScenarios'
import type {
  AiAppItem,
  AiEvidenceItem,
  AiInferenceItem,
  AiListResult,
  AiModelItem,
  AiOverview,
  AiQuery,
  AiRunInput,
  AiRunResult,
  AiRunStep
} from './types'

/**
 * 演示态本地数据源（模拟）：只在内存中维护，不连接任何算法服务。
 * 用于内部演示时呈现完整的「调用 → 推理 → 结论 → 记录 → 复核」闭环。
 */

const apps: AiAppItem[] = AI_APP_SEED.map((item) => ({ ...item }))
const models: AiModelItem[] = AI_MODEL_SEED.map((item) => ({ ...item }))
const inferences: AiInferenceItem[] = AI_INFERENCE_SEED.map((item) => ({ ...item }))

let inferenceSeq = inferences.length

function paginate<T>(rows: T[], query: AiQuery): AiListResult<T> {
  const pageIndex = Number(query.pageIndex) || 1
  const pageSize = Number(query.pageSize) || 10
  const start = (pageIndex - 1) * pageSize
  return { list: rows.slice(start, start + pageSize), total: rows.length }
}

function matchKeyword(row: Record<string, unknown>, keyword: string): boolean {
  return Object.values(row).some(
    (value) => typeof value === 'string' && value.toLowerCase().includes(keyword)
  )
}

export function queryAiApps(query: AiQuery): AiListResult<AiAppItem> {
  const keyword = query.keyword?.trim().toLowerCase()
  let rows = [...apps]
  if (keyword)
    rows = rows.filter((item) => matchKeyword(item as unknown as Record<string, unknown>, keyword))
  if (query.category?.trim()) rows = rows.filter((item) => item.category === query.category)
  if (query.stage?.trim()) rows = rows.filter((item) => item.stage === query.stage)
  if (query.status?.trim()) rows = rows.filter((item) => item.status === query.status)
  return paginate(rows, query)
}

export function queryAiModels(query: AiQuery): AiListResult<AiModelItem> {
  const keyword = query.keyword?.trim().toLowerCase()
  let rows = [...models]
  if (keyword)
    rows = rows.filter((item) => matchKeyword(item as unknown as Record<string, unknown>, keyword))
  if (query.status?.trim()) rows = rows.filter((item) => item.status === query.status)
  return paginate(rows, query)
}

export function queryAiInferences(query: AiQuery): AiListResult<AiInferenceItem> {
  const keyword = query.keyword?.trim().toLowerCase()
  let rows = [...inferences].sort((a, b) => b.inferredAt.localeCompare(a.inferredAt))
  if (keyword) {
    rows = rows.filter(
      (item) =>
        item.targetId.toLowerCase().includes(keyword) ||
        item.eventId.toLowerCase().includes(keyword) ||
        item.appName.toLowerCase().includes(keyword) ||
        item.conclusion.toLowerCase().includes(keyword)
    )
  }
  if (query.appId?.trim()) rows = rows.filter((item) => item.appId === query.appId)
  if (query.reviewStatus?.trim())
    rows = rows.filter((item) => item.reviewStatus === query.reviewStatus)
  if (query.startTime) rows = rows.filter((item) => item.inferredAt >= query.startTime!)
  if (query.endTime) rows = rows.filter((item) => item.inferredAt <= query.endTime!)
  return paginate(rows, query)
}

export function getAiAppById(id: string): AiAppItem | undefined {
  return apps.find((item) => item.id === id)
}

export function getAiModelById(id: string): AiModelItem | undefined {
  return models.find((item) => item.id === id)
}

export function getAiInferenceById(id: string): AiInferenceItem | undefined {
  return inferences.find((item) => item.id === id)
}

export function toggleAiApp(id: string, enabled: boolean): boolean {
  const app = apps.find((item) => item.id === id)
  if (!app) return false
  app.status = enabled ? '运行中' : '已停用'
  return true
}

export function getAiOverview(): AiOverview {
  const confidences = inferences.map((item) => item.confidence)
  const today = '2026-12-23'
  return {
    appCount: apps.length,
    runningAppCount: apps.filter((item) => item.status === '运行中').length,
    modelCount: models.length,
    todayInferenceCount: inferences.filter((item) => item.inferredAt.startsWith(today)).length,
    avgConfidence: confidences.length
      ? Number((confidences.reduce((sum, item) => sum + item, 0) / confidences.length).toFixed(1))
      : 0,
    pendingReviewCount: inferences.filter((item) => item.reviewStatus === '待复核').length
  }
}

function nowText(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const CONCLUSION_TEMPLATES: Record<string, string> = {
  'ai-app-01': '识别为小型多旋翼无人机，多源观测一致，型号推断置信度较高',
  'ai-app-02': '预测目标将进入识别处置区，侵入概率 0.86，意图标签：抵近侦察',
  'ai-app-03': '智能研判结论：高危，与规则判级一致，判级依据完整可追溯',
  'ai-app-04': '判定为协同蜂群，编队规模 4，建议关联激光/高功率微波预案',
  'ai-app-05': '复核为小型多旋翼目标，外形特征匹配，排除鸟类虚警',
  'ai-app-06': '推荐「高危目标无线电驱离预案」，匹配度 0.91，待人工确认',
  'ai-app-07': '生成事件复盘摘要，处置链路无中断，建议优化光电接力时机'
}

function buildEvidence(app: AiAppItem, targetId: string): AiEvidenceItem[] {
  const common: AiEvidenceItem[] = [
    { label: '目标标识', value: targetId, source: '目标航迹' },
    { label: '时间语义', value: '按来源标注，北京时间已对齐', source: '数据契约' }
  ]
  const byApp: Record<string, AiEvidenceItem[]> = {
    'ai-app-01': [
      { label: '雷达点迹', value: 'R-01 · 距离 1.24 km · 高度 86 m', source: '雷达 R-01' },
      { label: '无线侦测', value: 'W-02 · 2.4 GHz 遥控链路', source: '无线侦测 W-02' },
      { label: '光电复核', value: 'EO-03 · 旋翼外形特征命中', source: '光电 EO-03' }
    ],
    'ai-app-02': [
      { label: '航迹外推', value: '30s 预测点进入识别处置区(70)', source: '区域管理' },
      { label: '机动特征', value: '持续小角度修正、无明显规避', source: '航迹序列' }
    ],
    'ai-app-03': [
      { label: '属性风险函数', value: '9 个函数族加权得分 0.78', source: '威胁等级评估模型' },
      { label: '区域类型', value: '识别处置区 · 优先级 70', source: '区域管理' },
      { label: '名单比对', value: '未命中白名单', source: '黑白名单库' }
    ],
    'ai-app-04': [
      { label: '编队聚类', value: '4 机同一簇，间距稳定', source: '雷达 R-01' },
      { label: '协同机动', value: '速度一致性 0.93', source: '航迹序列' }
    ],
    'ai-app-05': [
      { label: '小目标检测', value: '12/12 帧稳定检出', source: '光电 EO-03' },
      { label: '外形比对', value: '旋翼布局与型号库一致', source: '图像特征库' }
    ],
    'ai-app-06': [
      { label: '设备可用性', value: '驱离设备 D-02 在线', source: '设备运行监控' },
      { label: '历史效果', value: '同类场景 23 次，成功率 0.87', source: '历史事件' }
    ],
    'ai-app-07': [
      { label: '过程归纳', value: '14 个过程节点归并 5 阶段', source: '事件过程记录' },
      { label: '成效对比', value: '处置回执 3/3 成功', source: '历史事件' }
    ]
  }
  return [...common, ...(byApp[app.id] || [])]
}

export function runAiInference(input: AiRunInput): AiRunResult | undefined {
  const app = apps.find((item) => item.id === input.appId)
  if (!app) return undefined
  const model = models.find((item) => item.id === app.modelId)
  const targetId = input.targetId?.trim() || `UAV-${Date.now().toString().slice(-8)}`
  const steps: AiRunStep[] = [
    {
      title: '数据接入与对齐',
      detail: '汇聚雷达 / 无线侦测 / 光电 / ADS-B 观测，按来源标注对齐时间语义',
      costMs: 28
    },
    {
      title: '特征提取',
      detail: `提取 ${app.capabilityPoints.slice(0, 3).join('、')} 等特征`,
      costMs: 42
    },
    {
      title: '模型推理',
      detail: `调用 ${app.modelName} ${app.version} 执行推理`,
      costMs: model?.latencyMs ?? 86
    },
    { title: '结论生成', detail: '生成结论、置信度与证据链，写入研判记录等待人工复核', costMs: 19 }
  ]
  const latencyMs = steps.reduce((sum, step) => sum + step.costMs, 0)
  const preset = getAiScenarioPreset(app.id, input.scenarioId)
  const evidence = preset?.evidence || buildEvidence(app, targetId)
  const confidence = Number(
    Math.min(99.2, (preset?.confidence ?? app.confidence) + (Math.random() * 1.2 - 0.5)).toFixed(1)
  )
  const inferredAt = nowText()
  inferenceSeq += 1
  const inferenceId = `ai-inf-${String(inferenceSeq).padStart(4, '0')}`
  const conclusion =
    preset?.conclusion || CONCLUSION_TEMPLATES[app.id] || '完成智能研判，输出结论与证据链'
  const inputSummary =
    preset?.inputSummary || input.scenario?.trim() || `自定义场景：${app.inputContract}`
  inferences.unshift({
    id: inferenceId,
    inferredAt,
    eventId: input.eventId?.trim() || `EVT-${targetId.slice(-8)}`,
    targetId,
    appId: app.id,
    appName: app.appName,
    modelName: app.modelName,
    inputSummary,
    conclusion,
    confidence,
    latencyMs,
    evidence,
    reviewStatus: '待复核'
  })
  app.invokeCount += 1
  app.lastInvokedAt = inferredAt
  return {
    inferenceId,
    appName: app.appName,
    modelName: app.modelName,
    targetId,
    conclusion,
    confidence,
    latencyMs,
    evidence,
    steps
  }
}
