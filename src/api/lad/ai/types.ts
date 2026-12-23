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
}

export interface AiOverview {
  appCount: number
  runningAppCount: number
  modelCount: number
  todayInferenceCount: number
  avgConfidence: number
  pendingReviewCount: number
}
