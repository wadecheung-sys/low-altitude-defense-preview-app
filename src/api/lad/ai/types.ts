/** AI 智能应用 · 演示态数据契约（模拟，非真实算法服务） */

export const AI_CAPABILITY_CATEGORIES = [
  '目标识别',
  '航迹预测',
  '威胁研判',
  '蜂群识别',
  '图像复核',
  '预案推荐',
  '复盘摘要'
] as const

export type AiCapabilityCategory = (typeof AI_CAPABILITY_CATEGORIES)[number]

export const AI_STAGES = ['发现', '评估', '处置', '结束'] as const
export type AiStage = (typeof AI_STAGES)[number]

/** 智能应用的运行状态：决定某项业务能力当前是否可被调用 */
export const AI_RUN_STATUSES = ['运行中', '已停用'] as const
export type AiRunStatus = (typeof AI_RUN_STATUSES)[number]

/**
 * 算法模型的版本生命周期阶段：模型资产是被版本化管理的注册条目，不随应用启停而改变。
 * 行业口径中模型注册表负责版本、评测基准与阶段流转，不负责推理执行。
 */
export const AI_MODEL_STAGES = ['待验证', '已发布', '已下线'] as const
export type AiModelStage = (typeof AI_MODEL_STAGES)[number]

/** 模型资产变更记录：版本发布与阶段流转都需留下操作者、时间与原因 */
export interface AiModelChangeItem {
  id: string
  modelId: string
  modelName: string
  action: '版本发布' | '阶段变更' | '待验证登记'
  fromVersion?: string
  toVersion: string
  fromStage?: AiModelStage
  toStage: AiModelStage
  operator: string
  changedAt: string
  reason: string
  /** 评测依据：关联的测试数据集编码 */
  datasetRef?: string
  /** 本次变更同步了绑定版本的应用数 */
  affectedAppCount: number
}

export interface AiModelChangeInput {
  id: string
  action: '发布新版本' | '设为待验证' | '发布候选版本' | '下线模型' | '回退版本'
  /** 发布新版本 / 回退版本时指定目标版本号 */
  version?: string
  operator: string
  reason: string
  datasetRef?: string
}

export const AI_REVIEW_STATUSES = ['待复核', '已确认', '已驳回'] as const
export type AiReviewStatus = (typeof AI_REVIEW_STATUSES)[number]

export const AI_TRIGGER_MODES = ['事件驱动', '周期触发', '人工触发'] as const
export type AiTriggerMode = (typeof AI_TRIGGER_MODES)[number]

export const AI_TRIGGER_SOURCES = ['自动触发', '试运行', '测试数据集'] as const
export type AiTriggerSource = (typeof AI_TRIGGER_SOURCES)[number]

export const AI_FEEDBACK_TAGS = ['结论正确', '误报', '来源缺失', '处置建议偏差'] as const
export type AiFeedbackTag = (typeof AI_FEEDBACK_TAGS)[number]

export interface AiEvidenceItem {
  label: string
  value: string
  source?: string
}

export interface AiAppItem {
  id: string
  appCode: string
  appName: string
  category: AiCapabilityCategory
  stage: AiStage
  modelId: string
  modelName: string
  inputContract: string
  outputConclusion: string
  confidence: number
  invokeCount: number
  lastInvokedAt: string
  version: string
  status: AiRunStatus
  triggerMode: AiTriggerMode
  description: string
  capabilityPoints: string[]
}

export interface AiModelItem {
  id: string
  modelCode: string
  modelName: string
  modelType: string
  version: string
  inputContract: string
  outputContract: string
  accuracy: number
  recall: number
  latencyMs: number
  relatedAppIds: string[]
  /** 版本生命周期阶段，与智能应用的「运行中/已停用」是不同语义 */
  status: AiModelStage
  /** 评测基准：指标来自哪条测试数据集，避免准确率/召回率成为无出处的数字 */
  evalDatasetRef?: string
  owner?: string
  updatedAt: string
  description: string
}

export interface AiInferenceItem {
  id: string
  inferredAt: string
  eventId: string
  targetId: string
  appId: string
  appName: string
  modelName: string
  inputSummary: string
  conclusion: string
  confidence: number
  latencyMs: number
  evidence: AiEvidenceItem[]
  reviewStatus: AiReviewStatus
  reviewer?: string
  reviewedAt?: string
  reviewOpinion?: string
  feedbackTag?: AiFeedbackTag
  triggerSource: AiTriggerSource
}

export interface AiListResult<T> {
  list: T[]
  total: number
}

export interface AiQuery {
  pageIndex?: number
  pageSize?: number
  keyword?: string
  category?: string
  stage?: string
  status?: string
  appId?: string
  reviewStatus?: string
  triggerSource?: string
  startTime?: string
  endTime?: string
}

export interface AiRunInput {
  appId: string
  targetId?: string
  eventId?: string
  /** 预设场景 ID；选中自定义场景时不传，改用 scenario 文本 */
  scenarioId?: string
  scenario?: string
  /** 测试数据集串联运行时，上一环节的结论作为下一环节的输入上下文 */
  chainContext?: string
  triggerSource?: AiTriggerSource
}

export interface AiRunStep {
  title: string
  detail: string
  costMs: number
}

export interface AiRunResult {
  inferenceId: string
  appName: string
  modelName: string
  targetId: string
  conclusion: string
  confidence: number
  latencyMs: number
  evidence: AiEvidenceItem[]
  steps: AiRunStep[]
  /** 同目标同应用已存在待复核记录时置位，提示本次为重复研判 */
  duplicated?: boolean
}

export interface AiOverview {
  appCount: number
  runningAppCount: number
  modelCount: number
  publishedModelCount: number
  todayInferenceCount: number
  avgConfidence: number
  pendingReviewCount: number
  /** 人工复核采纳率（已确认 / 已复核），演示态指标口径 */
  adoptionRate: number
  reviewedCount: number
}

export interface AiDataSourceItem {
  id: string
  code: string
  name: string
  channel: string
  timeSemantic: string
  observationWindow: string
  relatedAppIds: string[]
  degradeNote: string
}

export interface AiRoadmapItem {
  id: string
  name: string
  category: string
  stage: AiStage
  expected: string
  description: string
}

export interface AiPlaybookStep {
  appId: string
  scenarioId: string
  stage: AiStage
  note: string
  /** 该用例步骤的预期输出，用于与实际研判结论对照（是否符合预期由人工复核确认） */
  expected?: string
}

export interface AiPlaybookItem {
  id: string
  code: string
  name: string
  situation: string
  description: string
  /** 整条用例的预期结论（期望判级 / 期望链路产出） */
  expected?: string
  targetId: string
  eventId: string
  steps: AiPlaybookStep[]
}

export interface AiPlaybookStepResult {
  appId: string
  appName: string
  stage: AiStage
  inferenceId: string
  conclusion: string
  confidence: number
  latencyMs: number
  inputSummary: string
  /** 该步骤的预期输出，与实际结论并列展示 */
  expected?: string
}

export interface AiPlaybookResult {
  playbookId: string
  playbookName: string
  /** 整条用例的预期结论，与 steps 中的实际输出对照 */
  expected?: string
  targetId: string
  eventId: string
  steps: AiPlaybookStepResult[]
  totalLatencyMs: number
  /** 因应用已停用而跳过的步骤说明，避免「少了一步」无从察觉 */
  skippedSteps?: string[]
}

export interface AiReviewInput {
  id: string
  action: '已确认' | '已驳回'
  reviewer: string
  reviewOpinion?: string
  feedbackTag?: AiFeedbackTag
}
