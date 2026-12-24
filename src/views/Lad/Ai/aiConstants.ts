import {
  AI_CAPABILITY_CATEGORIES,
  AI_MODEL_STAGES,
  AI_REVIEW_STATUSES,
  AI_RUN_STATUSES,
  AI_STAGES,
  AI_TRIGGER_SOURCES
} from '@/api/lad/ai/types'
import type { AiModelStage } from '@/api/lad/ai/types'
import { allOption } from '../shared/ladOptionConstants'

/** 查询栅格布局（与既有 LAD 列表页一致） */
export const AI_SEARCH_COL = { span: 6 } as const

export const aiCategoryOptions = [
  allOption,
  ...AI_CAPABILITY_CATEGORIES.map((item) => ({ label: item, value: item }))
]
export const aiStageOptions = [
  allOption,
  ...AI_STAGES.map((item) => ({ label: item, value: item }))
]
/** 智能应用：运行状态（是否可被调用） */
export const aiStatusOptions = [
  allOption,
  ...AI_RUN_STATUSES.map((item) => ({ label: item, value: item }))
]
/** 算法模型：版本生命周期阶段，与上面的应用运行状态是不同语义 */
export const aiModelStageOptions = [
  allOption,
  ...AI_MODEL_STAGES.map((item) => ({ label: item, value: item }))
]

export function modelStageTagType(stage: AiModelStage): 'success' | 'warning' | 'info' {
  if (stage === '已发布') return 'success'
  if (stage === '待验证') return 'warning'
  return 'info'
}
export const aiReviewOptions = [
  allOption,
  ...AI_REVIEW_STATUSES.map((item) => ({ label: item, value: item }))
]
export const aiTriggerSourceOptions = [
  allOption,
  ...AI_TRIGGER_SOURCES.map((item) => ({ label: item, value: item }))
]

export function aiAppOptions(apps: { id: string; appName: string }[]) {
  return [allOption, ...apps.map((item) => ({ label: item.appName, value: item.id }))]
}

export function confidenceTagType(
  confidence: number
): 'success' | 'primary' | 'warning' | 'danger' {
  if (confidence >= 95) return 'success'
  if (confidence >= 90) return 'primary'
  if (confidence >= 85) return 'warning'
  return 'danger'
}

export function reviewTagType(status: string): 'success' | 'warning' | 'info' | 'danger' {
  if (status === '已确认') return 'success'
  if (status === '待复核') return 'warning'
  if (status === '已驳回') return 'danger'
  return 'info'
}

export const UI = {
  appName: '应用名称',
  appCode: '应用编码',
  category: '能力类别',
  stage: '作用环节',
  modelName: '关联模型',
  confidence: '置信度',
  invokeCount: '调用次数',
  lastInvokedAt: '最近调用',
  status: '运行状态',
  modelStage: '生命周期',
  version: '版本',
  detail: '详情',
  modelPublish: '版本与状态维护',
  modelValidate: '校验',
  modelChange: '变更记录',
  run: '试运行',
  runInference: '新建试运行',
  refresh: '刷新',
  modelCheck: '模型校验',
  inferredAt: '研判时间',
  targetId: '目标ID',
  eventId: '事件ID',
  conclusion: 'AI 研判结论',
  latency: '推理耗时',
  reviewStatus: '人工复核',
  triggerSource: '触发来源',
  review: '复核',
  evidence: '证据链'
} as const

export const AI_RUN_STEP_TITLES = ['数据接入与对齐', '特征提取', '模型推理', '结论生成'] as const
