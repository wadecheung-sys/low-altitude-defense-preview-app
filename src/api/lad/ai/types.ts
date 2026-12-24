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

export const AI_RUN_STATUSES = ['运行中', '已停用'] as const
export type AiRunStatus = (typeof AI_RUN_STATUSES)[number]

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
  status: AiRunStatus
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
