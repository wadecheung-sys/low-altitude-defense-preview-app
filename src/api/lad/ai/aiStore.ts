import { AI_DATA_SOURCES } from './aiDataSources'
import { AI_PLAYBOOKS, getAiPlaybook } from './aiPlaybooks'
import { AI_ROADMAP } from './aiRoadmap'
import { AI_APP_SEED, AI_INFERENCE_SEED, AI_MODEL_SEED } from './aiSeed'
import { getAiScenarioPreset } from './aiScenarios'
import type {
  AiAppItem,
  AiDataSourceItem,
  AiEvidenceItem,
  AiInferenceItem,
  AiListResult,
  AiModelChangeInput,
  AiModelChangeItem,
  AiModelItem,
  AiModelSaveInput,
  AiOverview,
  AiPlaybookItem,
  AiPlaybookResult,
  AiPlaybookStepResult,
  AiQuery,
  AiReviewInput,
  AiRoadmapItem,
  AiRunInput,
  AiRunResult,
  AiRunStep
} from './types'

/**
 * 演示态本地数据源（模拟）：只在内存中维护，不连接任何算法服务。
 * 用于内部演示时呈现完整的「调用 → 推理 → 结论 → 记录 → 复核」闭环。
 */

const DAY_MS = 24 * 3600 * 1000
/** 种子数据的基准日：种子时间以此为锚整体平移，使「今日研判」在任意日期演示都成立 */
const SEED_DAY = '2026-12-23'
const STORAGE_KEY = 'lad-ai-session-v1'

const pad = (n: number) => String(n).padStart(2, '0')
const dayText = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function nowText(): string {
  const d = new Date()
  return `${dayText(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** 种子基准日相对今天的偏移天数；种子中 12-23 的记录因此落在今天，12-22 落在昨天 */
const DAY_SHIFT = Math.round(
  (new Date(`${dayText(new Date())}T00:00:00`).getTime() -
    new Date(`${SEED_DAY}T00:00:00`).getTime()) /
    DAY_MS
)

function shiftDateTime(text: string | undefined): string | undefined {
  if (!text || !DAY_SHIFT) return text
  const d = new Date(text.replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return text
  const shifted = new Date(d.getTime() + DAY_SHIFT * DAY_MS)
  return `${dayText(shifted)} ${pad(shifted.getHours())}:${pad(shifted.getMinutes())}:${pad(shifted.getSeconds())}`
}

const apps: AiAppItem[] = AI_APP_SEED.map((item) => ({
  ...item,
  lastInvokedAt: shiftDateTime(item.lastInvokedAt) || item.lastInvokedAt
}))
const models: AiModelItem[] = AI_MODEL_SEED.map((item) => ({ ...item }))
const inferences: AiInferenceItem[] = AI_INFERENCE_SEED.map((item) => ({
  ...item,
  inferredAt: shiftDateTime(item.inferredAt) || item.inferredAt,
  reviewedAt: shiftDateTime(item.reviewedAt)
}))

let inferenceSeq = inferences.length
let sessionInferenceCount = 0
let modelChangeSeq = 0
let modelSeq = models.length
/** 模型资产变更台账：版本发布与阶段流转都要留痕，状态不能只是颜色不同的标签 */
const modelChanges: AiModelChangeItem[] = []
const SEED_DAY_COUNT = inferences.filter((item) =>
  item.inferredAt.startsWith(dayText(new Date()))
).length

interface AiSessionSnapshot {
  day: string
  inferenceSeq: number
  sessionInferenceCount: number
  modelChangeSeq: number
  modelSeq?: number
  apps: AiAppItem[]
  inferences: AiInferenceItem[]
  models: AiModelItem[]
  modelChanges: AiModelChangeItem[]
}

/**
 * 会话持久化：当天内刷新页面不丢失试运行记录、复核结果与启停状态；
 * 跨天自动回到种子数据（重新按当天平移），避免演示时日期口径错乱。
 */
function restoreSession() {
  try {
    if (typeof sessionStorage === 'undefined') return
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const snapshot = JSON.parse(raw) as AiSessionSnapshot
    if (snapshot.day !== dayText(new Date())) return
    apps.splice(0, apps.length, ...snapshot.apps)
    inferences.splice(0, inferences.length, ...snapshot.inferences)
    if (snapshot.models) models.splice(0, models.length, ...snapshot.models)
    if (snapshot.modelChanges) modelChanges.splice(0, modelChanges.length, ...snapshot.modelChanges)
    inferenceSeq = snapshot.inferenceSeq
    sessionInferenceCount = snapshot.sessionInferenceCount
    modelChangeSeq = snapshot.modelChangeSeq ?? 0
    modelSeq = snapshot.modelSeq ?? models.length
  } catch {
    /* 快照损坏时忽略，回退到种子数据 */
  }
}

function persistSession() {
  try {
    if (typeof sessionStorage === 'undefined') return
    const snapshot: AiSessionSnapshot = {
      day: dayText(new Date()),
      inferenceSeq,
      sessionInferenceCount,
      modelChangeSeq,
      modelSeq,
      apps,
      inferences,
      models,
      modelChanges
    }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch {
    /* 存储不可用或超限时忽略，不影响当次演示 */
  }
}

restoreSession()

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
  if (query.stage?.trim()) {
    const stageAppIds = new Set(
      apps.filter((item) => item.stage === query.stage).map((item) => item.id)
    )
    rows = rows.filter((item) => stageAppIds.has(item.appId))
  }
  if (query.reviewStatus?.trim())
    rows = rows.filter((item) => item.reviewStatus === query.reviewStatus)
  if (query.triggerSource?.trim())
    rows = rows.filter((item) => item.triggerSource === query.triggerSource)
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
  persistSession()
  return true
}

/** 演示态版本号递增：主版本不变、次版本 +1，用于表达一次模型迭代 */
function nextVersion(version: string): string {
  const match = version.match(/^V(\d+)\.(\d+)\.(\d+)$/)
  if (!match) return `${version}.1`
  return `V${match[1]}.${Number(match[2]) + 1}.0`
}

/**
 * 模型资产变更：版本发布与生命周期阶段流转都留痕，并让状态变化触发后续动作。
 * 发布新版本时同步绑定该模型的智能应用版本快照，避免「应用展示版本」与「资产当前版本」漂移。
 */
export function changeAiModel(input: AiModelChangeInput): AiModelChangeItem | undefined {
  const model = models.find((item) => item.id === input.id)
  if (!model) return undefined
  const fromVersion = model.version
  const fromStage = model.status
  const isRelease =
    input.action === '发布新版本' || input.action === '发布候选版本' || input.action === '回退版本'
  const toStage = isRelease ? '已发布' : input.action === '下线模型' ? '已下线' : '待验证'
  const toVersion = isRelease
    ? input.version?.trim() ||
      (input.action === '发布新版本' ? nextVersion(fromVersion) : fromVersion)
    : fromVersion

  let affectedAppCount = 0
  if (isRelease && toVersion !== fromVersion) {
    apps.forEach((app) => {
      if (app.modelId !== model.id) return
      app.version = toVersion
      app.modelName = model.modelName
      affectedAppCount += 1
    })
  } else if (toStage === '已下线' || toStage === '待验证') {
    affectedAppCount = model.relatedAppIds.length
  }

  model.status = toStage
  model.version = toVersion
  model.updatedAt = nowText()
  if (input.datasetRef && isRelease) model.evalDatasetRef = input.datasetRef
  modelChangeSeq += 1
  const record: AiModelChangeItem = {
    id: `ai-mc-${String(modelChangeSeq).padStart(4, '0')}`,
    modelId: model.id,
    modelName: model.modelName,
    action: isRelease ? '版本发布' : input.action === '下线模型' ? '阶段变更' : '待验证登记',
    fromVersion,
    toVersion,
    fromStage,
    toStage,
    operator: input.operator.trim() || '算法管理员',
    changedAt: nowText(),
    reason: input.reason.trim() || '按评测基准完成版本维护',
    datasetRef: input.datasetRef,
    affectedAppCount
  }
  modelChanges.unshift(record)
  persistSession()
  return record
}

export function queryAiModelChanges(modelId?: string): AiModelChangeItem[] {
  return modelChanges
    .filter((item) => !modelId || item.modelId === modelId)
    .map((item) => ({ ...item }))
}

/** 认证密钥只脱敏存储：演示登记用，不用于任何真实调用；已脱敏的值原样保留 */
function maskApiKey(raw?: string): string | undefined {
  const text = raw?.trim()
  if (!text) return undefined
  if (text.includes('****')) return text
  return text.length > 8 ? `${text.slice(0, 4)}****${text.slice(-4)}` : '****'
}

/**
 * 新增 / 编辑模型资产：配置参数、评测基准与契约由人工维护。
 * 新增资产默认「待验证」、不绑定应用；版本与生命周期仍走「维护」动作，编辑不改动。
 */
export function saveAiModel(input: AiModelSaveInput): AiModelItem | undefined {
  const operator = input.operator?.trim() || '算法管理员'
  const apiKey = maskApiKey(input.apiKey)
  if (input.id) {
    const model = models.find((item) => item.id === input.id)
    if (!model) return undefined
    if (input.modelName.trim()) model.modelName = input.modelName.trim()
    if (input.modelType.trim()) model.modelType = input.modelType.trim()
    model.provider = input.provider?.trim() || undefined
    model.accessMode = input.accessMode?.trim() || undefined
    model.accessUrl = input.accessUrl?.trim() || undefined
    if (apiKey) model.apiKey = apiKey
    model.maxTokens = input.maxTokens
    model.owner = input.owner?.trim() || undefined
    if (input.inputContract.trim()) model.inputContract = input.inputContract.trim()
    if (input.outputContract.trim()) model.outputContract = input.outputContract.trim()
    if (input.accuracy !== undefined) model.accuracy = Number(input.accuracy)
    if (input.recall !== undefined) model.recall = Number(input.recall)
    if (input.latencyMs !== undefined) model.latencyMs = Number(input.latencyMs)
    model.evalDatasetRef = input.evalDatasetRef || undefined
    if (input.description.trim()) model.description = input.description.trim()
    model.updatedAt = nowText()
    modelChangeSeq += 1
    modelChanges.unshift({
      id: `ai-mc-${String(modelChangeSeq).padStart(4, '0')}`,
      modelId: model.id,
      modelName: model.modelName,
      action: '配置更新',
      fromVersion: model.version,
      toVersion: model.version,
      fromStage: model.status,
      toStage: model.status,
      operator,
      changedAt: nowText(),
      reason: input.reason?.trim() || '更新配置参数与评测基准登记',
      affectedAppCount: 0
    })
    persistSession()
    return model
  }
  modelSeq += 1
  const model: AiModelItem = {
    id: `ai-model-${String(modelSeq).padStart(2, '0')}`,
    modelCode: `MDL-NEW-${String(modelSeq).padStart(3, '0')}`,
    modelName: input.modelName.trim(),
    modelType: input.modelType.trim() || '对话模型',
    version: input.version?.trim() || 'V1.0.0',
    inputContract: input.inputContract.trim(),
    outputContract: input.outputContract.trim(),
    accuracy: Number(input.accuracy ?? 0),
    recall: Number(input.recall ?? 0),
    latencyMs: Number(input.latencyMs ?? 0),
    relatedAppIds: [],
    status: '待验证',
    evalDatasetRef: input.evalDatasetRef || undefined,
    owner: input.owner?.trim() || undefined,
    updatedAt: nowText(),
    description: input.description.trim(),
    provider: input.provider?.trim() || undefined,
    accessMode: input.accessMode?.trim() || undefined,
    accessUrl: input.accessUrl?.trim() || undefined,
    apiKey,
    maxTokens: input.maxTokens
  }
  models.push(model)
  modelChangeSeq += 1
  modelChanges.unshift({
    id: `ai-mc-${String(modelChangeSeq).padStart(4, '0')}`,
    modelId: model.id,
    modelName: model.modelName,
    action: '资产登记',
    toVersion: model.version,
    toStage: '待验证',
    operator,
    changedAt: nowText(),
    reason: input.reason?.trim() || '登记新模型资产，待完成评测基准校验后发布',
    datasetRef: model.evalDatasetRef,
    affectedAppCount: 0
  })
  persistSession()
  return model
}

export function getAiOverview(): AiOverview {
  // 已驳回的结论不再计入平均置信度，避免被人工否定的样本抬高/拉低指标
  const confidences = inferences
    .filter((item) => item.reviewStatus !== '已驳回')
    .map((item) => item.confidence)
  const reviewed = inferences.filter(
    (item) => item.reviewStatus === '已确认' || item.reviewStatus === '已驳回'
  )
  const adopted = reviewed.filter((item) => item.reviewStatus === '已确认').length
  return {
    appCount: apps.length,
    runningAppCount: apps.filter((item) => item.status === '运行中').length,
    modelCount: models.length,
    publishedModelCount: models.filter((item) => item.status === '已发布').length,
    todayInferenceCount: SEED_DAY_COUNT + sessionInferenceCount,
    avgConfidence: confidences.length
      ? Number((confidences.reduce((sum, item) => sum + item, 0) / confidences.length).toFixed(1))
      : 0,
    pendingReviewCount: inferences.filter((item) => item.reviewStatus === '待复核').length,
    adoptionRate: reviewed.length ? Number(((adopted / reviewed.length) * 100).toFixed(1)) : 0,
    reviewedCount: reviewed.length
  }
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
  // 已停用的应用 / 模型不参与推理，「停用」必须在业务上真正生效
  if (!app || app.status !== '运行中') return undefined
  const model = models.find((item) => item.id === app.modelId)
  // 模型资产只提供「已发布」版本供调用；应用停用与模型生命周期是两条独立约束
  if (!model || model.status !== '已发布') return undefined
  const targetId = input.targetId?.trim() || `UAV-${Date.now().toString().slice(-8)}`
  const duplicated = inferences.some(
    (item) => item.appId === app.id && item.targetId === targetId && item.reviewStatus === '待复核'
  )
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
  const chainContext = input.chainContext?.trim()
  const evidence: AiEvidenceItem[] = [...(preset?.evidence || buildEvidence(app, targetId))]
  if (chainContext) {
    evidence.push({
      label: '链路上下文',
      value: chainContext,
      source: '上一环节研判结论'
    })
  }
  const confidence = Number(
    Math.min(99.2, (preset?.confidence ?? app.confidence) + (Math.random() * 1.2 - 0.5)).toFixed(1)
  )
  const inferredAt = nowText()
  inferenceSeq += 1
  const inferenceId = `ai-inf-${String(inferenceSeq).padStart(4, '0')}`
  const conclusion =
    preset?.conclusion || CONCLUSION_TEMPLATES[app.id] || '完成智能研判，输出结论与证据链'
  const baseSummary =
    preset?.inputSummary || input.scenario?.trim() || `自定义场景：${app.inputContract}`
  const inputSummary = chainContext
    ? `${baseSummary}；承接上一环节：${chainContext.slice(0, 60)}`
    : baseSummary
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
    reviewStatus: '待复核',
    triggerSource: input.triggerSource ?? '试运行'
  })
  app.invokeCount += 1
  app.lastInvokedAt = inferredAt
  sessionInferenceCount += 1
  persistSession()
  return {
    inferenceId,
    appName: app.appName,
    modelName: app.modelName,
    targetId,
    conclusion,
    confidence,
    latencyMs,
    evidence,
    steps,
    duplicated
  }
}

/** 人工复核：AI 只输出结论，确认或驳回由人完成，反馈标签用于演示态指标口径。 */
export function reviewAiInference(input: AiReviewInput): AiInferenceItem | undefined {
  const item = inferences.find((row) => row.id === input.id)
  if (!item || item.reviewStatus !== '待复核') return undefined
  item.reviewStatus = input.action
  item.reviewer = input.reviewer.trim() || '值班员'
  item.reviewedAt = nowText()
  item.reviewOpinion = input.reviewOpinion?.trim() || undefined
  item.feedbackTag = input.feedbackTag
  persistSession()
  return item
}

export function queryAiDataSources(): AiDataSourceItem[] {
  return AI_DATA_SOURCES.map((item) => ({ ...item }))
}

export function queryAiRoadmap(): AiRoadmapItem[] {
  return AI_ROADMAP.map((item) => ({ ...item }))
}

/**
 * 数据集的目标 / 事件 ID 含日期段（UAV-yyyymmdd-xxx）：与种子研判记录一样按当天平移，
 * 避免跨天演示时一键试运行产出带旧日期的目标 ID。同一天内重跑 ID 保持稳定，重复判定仍生效。
 */
function shiftPlaybookIds(playbook: AiPlaybookItem): AiPlaybookItem {
  if (!DAY_SHIFT) return playbook
  const today = dayText(new Date()).replace(/-/g, '')
  const shift = (id: string) => id.replace(/\d{8}/, today)
  return {
    ...playbook,
    targetId: shift(playbook.targetId),
    eventId: shift(playbook.eventId),
    steps: playbook.steps.map((step) => ({ ...step }))
  }
}

export function queryAiPlaybooks(): AiPlaybookItem[] {
  return AI_PLAYBOOKS.map((item) => shiftPlaybookIds(item))
}

/** 一键运行测试数据集：按环节串联多个应用，上一环结论写入下一环的链路上下文。 */
export function runAiPlaybook(playbookId: string): AiPlaybookResult | undefined {
  const raw = getAiPlaybook(playbookId)
  if (!raw) return undefined
  const playbook = shiftPlaybookIds(raw)
  const steps: AiPlaybookStepResult[] = []
  const skippedSteps: string[] = []
  let chainContext = ''
  for (const step of playbook.steps) {
    const result = runAiInference({
      appId: step.appId,
      scenarioId: step.scenarioId,
      targetId: playbook.targetId,
      eventId: playbook.eventId,
      chainContext: chainContext || undefined,
      triggerSource: '测试数据集'
    })
    if (!result) {
      // 应用已停用等原因导致未执行时显式记录，避免链路「少了一步」却无人察觉
      skippedSteps.push(
        `${step.stage} · ${getAiAppById(step.appId)?.appName ?? step.appId}（未执行：应用已停用或模型未发布）`
      )
      continue
    }
    const record = getAiInferenceById(result.inferenceId)
    steps.push({
      appId: step.appId,
      appName: result.appName,
      stage: step.stage,
      inferenceId: result.inferenceId,
      conclusion: result.conclusion,
      confidence: result.confidence,
      latencyMs: result.latencyMs,
      inputSummary: record?.inputSummary ?? '',
      expected: step.expected
    })
    chainContext = result.conclusion
  }
  return {
    playbookId: playbook.id,
    playbookName: playbook.name,
    expected: playbook.expected,
    targetId: playbook.targetId,
    eventId: playbook.eventId,
    steps,
    totalLatencyMs: steps.reduce((sum, step) => sum + step.latencyMs, 0),
    skippedSteps: skippedSteps.length ? skippedSteps : undefined
  }
}
