import { SUCCESS_CODE } from '@/constants'
import {
  changeAiModel,
  getAiAppById,
  getAiInferenceById,
  getAiModelById,
  getAiOverview,
  queryAiApps,
  queryAiDataSources,
  queryAiInferences,
  queryAiModelChanges,
  queryAiModels,
  queryAiPlaybooks,
  queryAiRoadmap,
  reviewAiInference,
  runAiInference,
  runAiPlaybook,
  saveAiModel,
  toggleAiApp
} from './aiStore'
import type {
  AiAppItem,
  AiInferenceItem,
  AiListResult,
  AiModelChangeInput,
  AiModelChangeItem,
  AiModelItem,
  AiModelSaveInput,
  AiOverview,
  AiPlaybookItem,
  AiPlaybookResult,
  AiQuery,
  AiReviewInput,
  AiRunInput,
  AiRunResult
} from './types'
import type { AiModelStage } from './types'

/**
 * AI 智能应用演示态接口：直接返回本地内存数据源，不发起网络请求、不依赖算法服务。
 * 与既有 `/mock/lad/*` 接口保持相同的 IResponse 形状，便于页面复用 useTable。
 */

function wrap<T>(data: T): IResponse<T> {
  return { code: SUCCESS_CODE, data } as IResponse<T>
}

function local<T>(data: T): Promise<IResponse<T>> {
  return Promise.resolve(wrap(data))
}

export function getAiAppListApi(params: AiQuery): Promise<IResponse<AiListResult<AiAppItem>>> {
  return local(queryAiApps(params))
}

export function getAiAppDetailApi(params: {
  id: string
}): Promise<IResponse<AiAppItem | undefined>> {
  return local(getAiAppById(params.id))
}

export function toggleAiAppApi(data: {
  id: string
  enabled: boolean
}): Promise<IResponse<{ success: boolean }>> {
  return local({ success: toggleAiApp(data.id, data.enabled) })
}

export function getAiModelListApi(params: AiQuery): Promise<IResponse<AiListResult<AiModelItem>>> {
  return local(queryAiModels(params))
}

export function getAiModelDetailApi(params: {
  id: string
}): Promise<IResponse<AiModelItem | undefined>> {
  return local(getAiModelById(params.id))
}

/**
 * 供业务页面判断能力是否可调用：模型只有「已发布」阶段才能被智能应用加载。
 * 应用启停与模型生命周期是两套语义，页面需同时满足才显示「可调用」。
 */
export function getAiModelStageMapApi(): Promise<IResponse<Record<string, AiModelStage>>> {
  const list = queryAiModels({ pageIndex: 1, pageSize: 100 }).list
  return local(Object.fromEntries(list.map((item) => [item.id, item.status])))
}

export function changeAiModelApi(
  data: AiModelChangeInput
): Promise<IResponse<AiModelChangeItem | undefined>> {
  return local(changeAiModel(data))
}

/** 新增 / 编辑模型资产：配置参数与评测基准的人工维护入口，新资产默认「待验证」 */
export function saveAiModelApi(
  data: AiModelSaveInput
): Promise<IResponse<AiModelItem | undefined>> {
  return local(saveAiModel(data))
}

export function getAiModelChangeListApi(params: {
  modelId?: string
}): Promise<IResponse<AiModelChangeItem[]>> {
  return local(queryAiModelChanges(params.modelId))
}

export function getAiInferenceListApi(
  params: AiQuery
): Promise<IResponse<AiListResult<AiInferenceItem>>> {
  return local(queryAiInferences(params))
}

export function getAiInferenceDetailApi(params: {
  id: string
}): Promise<IResponse<AiInferenceItem | undefined>> {
  return local(getAiInferenceById(params.id))
}

export function getAiOverviewApi(): Promise<IResponse<AiOverview>> {
  return local(getAiOverview())
}

export function runAiInferenceApi(data: AiRunInput): Promise<IResponse<AiRunResult | undefined>> {
  return local(runAiInference(data))
}

export function reviewAiInferenceApi(
  data: AiReviewInput
): Promise<IResponse<AiInferenceItem | undefined>> {
  return local(reviewAiInference(data))
}

export function getAiDataSourceListApi(): Promise<
  IResponse<ReturnType<typeof queryAiDataSources>>
> {
  return local(queryAiDataSources())
}

export function getAiRoadmapListApi(): Promise<IResponse<ReturnType<typeof queryAiRoadmap>>> {
  return local(queryAiRoadmap())
}

export function getAiPlaybookListApi(): Promise<IResponse<AiPlaybookItem[]>> {
  return local(queryAiPlaybooks())
}

export function runAiPlaybookApi(data: {
  id: string
}): Promise<IResponse<AiPlaybookResult | undefined>> {
  return local(runAiPlaybook(data.id))
}

export { AI_CUSTOM_SCENARIO_ID, aiScenarioOptions, getAiScenarioPreset } from './aiScenarios'
export { AI_DATA_SOURCES } from './aiDataSources'
export { AI_ROADMAP } from './aiRoadmap'
export { AI_PLAYBOOKS } from './aiPlaybooks'

export type { AiScenarioPreset } from './aiScenarios'
export type { AiDataSourceItem } from './types'

export type {
  AiAppItem,
  AiEvidenceItem,
  AiInferenceItem,
  AiModelChangeItem,
  AiModelItem,
  AiOverview,
  AiPlaybookItem,
  AiPlaybookResult,
  AiPlaybookStepResult,
  AiQuery,
  AiReviewInput,
  AiRunResult,
  AiRunStep
} from './types'

export {
  AI_CAPABILITY_CATEGORIES,
  AI_FEEDBACK_TAGS,
  AI_MODEL_ACCESS_MODES,
  AI_MODEL_STAGES,
  AI_STAGES,
  AI_TRIGGER_MODES,
  AI_TRIGGER_SOURCES
} from './types'
export type {
  AiFeedbackTag,
  AiModelAccessMode,
  AiModelSaveInput,
  AiModelStage,
  AiRoadmapItem,
  AiTriggerMode,
  AiTriggerSource
} from './types'
