<script setup lang="tsx">
import { computed, onActivated, onDeactivated, onMounted, reactive, ref, unref } from 'vue'
import {
  ElButton,
  ElDescriptions,
  ElDescriptionsItem,
  ElDialog,
  ElDrawer,
  ElOption,
  ElProgress,
  ElSelect,
  ElTag
} from 'element-plus'
import { ContentWrap } from '@/components/ContentWrap'
import { Search } from '@/components/Search'
import { Table } from '@/components/Table'
import { BaseButton } from '@/components/Button'
import { useTable } from '@/hooks/web/useTable'
import { CrudSchema, useCrudSchemas } from '@/hooks/web/useCrudSchemas'
import {
  getAiAppListApi,
  getAiInferenceListApi,
  getAiModelChangeListApi,
  getAiModelListApi,
  getAiPlaybookListApi
} from '@/api/lad/ai'
import type {
  AiAppItem,
  AiInferenceItem,
  AiModelChangeItem,
  AiModelItem,
  AiPlaybookItem
} from '@/api/lad/ai'
import type { AiModelChangeInput } from '@/api/lad/ai/types'
import { AI_SEARCH_COL, UI, aiModelStageOptions, modelStageTagType } from './aiConstants'
import { allOption } from '../shared/ladOptionConstants'
import AiModelChangeDialog from './components/AiModelChangeDialog.vue'
import AiModelEditDialog from './components/AiModelEditDialog.vue'

defineOptions({ name: 'LadAiModelList' })

type CheckState = '通过' | '关注' | '待补充'
interface CheckItem {
  label: string
  basis: string
  state: CheckState
  detail: string
}

const NEGATIVE_TAGS = ['误报', '来源缺失', '处置建议偏差']

const searchParams = ref<Recordable>({})
const drawerVisible = ref(false)
const activeModel = ref<AiModelItem | null>(null)
const checkVisible = ref(false)
const changeVisible = ref(false)
const editVisible = ref(false)
const editModel = ref<AiModelItem | null>(null)
const allModels = ref<AiModelItem[]>([])
const apps = ref<AiAppItem[]>([])
const playbooks = ref<AiPlaybookItem[]>([])
const inferences = ref<AiInferenceItem[]>([])
const modelChanges = ref<AiModelChangeItem[]>([])
const checkModelId = ref('')
const changeModel = ref<AiModelItem | null>(null)
const changeInitialAction = ref<AiModelChangeInput['action']>()
const changePresetReason = ref('')

const setSearchParams = (params: Recordable) => {
  searchParams.value = {
    keyword: params.keyword?.trim() || undefined,
    status: !params.status || params.status === allOption.value ? undefined : params.status
  }
  currentPage.value = 1
  getList()
}

const openDetail = (row: AiModelItem) => {
  activeModel.value = row
  drawerVisible.value = true
}

async function loadMeta() {
  const [modelRes, appRes, pbRes, infRes, changeRes] = await Promise.all([
    getAiModelListApi({ pageIndex: 1, pageSize: 100 }),
    getAiAppListApi({ pageIndex: 1, pageSize: 100 }),
    getAiPlaybookListApi(),
    getAiInferenceListApi({ pageIndex: 1, pageSize: 200 }),
    getAiModelChangeListApi({})
  ])
  allModels.value = modelRes.data.list
  apps.value = appRes.data.list
  playbooks.value = pbRes.data
  inferences.value = infRes.data.list
  modelChanges.value = changeRes.data
}

function loadAll() {
  getList()
  loadMeta().then(() => {
    if (activeModel.value) {
      activeModel.value =
        allModels.value.find((item) => item.id === activeModel.value?.id) ?? activeModel.value
    }
    if (changeModel.value) {
      changeModel.value =
        allModels.value.find((item) => item.id === changeModel.value?.id) ?? changeModel.value
    }
  })
}

/** 校验对象由行内入口确定，弹窗标题与内容都围绕这一条模型资产展开 */
const openCheck = (row: AiModelItem) => {
  checkModelId.value = row.id
  checkVisible.value = true
}

const openChange = (row: AiModelItem, action?: AiModelChangeInput['action'], reason?: string) => {
  changeModel.value = row
  changeInitialAction.value = action
  changePresetReason.value = reason || ''
  changeVisible.value = true
}

/** 新增 / 编辑共用入口：null 表示新增资产，否则编辑该行配置参数与评测基准 */
const openEdit = (row: AiModelItem | null) => {
  editModel.value = row
  editVisible.value = true
}

/** 模型类型选项：来自现有资产并预留对话模型，支持下拉新建类型 */
const modelTypeOptions = computed(() => {
  const types = new Set(allModels.value.map((item) => item.modelType))
  types.add('对话模型')
  return [...types]
})

const checkTarget = computed(
  () => allModels.value.find((item) => item.id === checkModelId.value) || null
)

/** 当前校验对象命中的测试数据集与用例步骤，作为「怎么校验」的评测依据 */
const checkDatasetHits = computed(() => {
  const model = checkTarget.value
  if (!model) return []
  return playbooks.value
    .map((pb) => ({
      code: pb.code,
      name: pb.name,
      hitSteps: pb.steps.filter((step) => model.relatedAppIds.includes(step.appId))
    }))
    .filter((item) => item.hitSteps.length > 0)
})
const checkExpectedTotal = computed(() =>
  checkDatasetHits.value.reduce((sum, item) => sum + item.hitSteps.length, 0)
)
const checkRows = computed(() =>
  inferences.value.filter((item) => item.modelName === checkTarget.value?.modelName)
)
const checkRegression = computed(() => {
  const appIds = checkTarget.value?.relatedAppIds ?? []
  const rows = inferences.value.filter(
    (item) => appIds.includes(item.appId) && item.triggerSource === '测试数据集'
  )
  return {
    total: rows.length,
    pending: rows.filter((item) => item.reviewStatus === '待复核').length
  }
})

const checkItems = computed<CheckItem[]>(() => {
  const model = checkTarget.value
  if (!model) return []
  const boundApps = apps.value.filter((item) => item.modelId === model.id)
  const lagged = boundApps.filter((item) => item.version !== model.version)
  const latencyRows = checkRows.value.filter((item) => item.latencyMs > 0)
  const avgLatency = latencyRows.length
    ? Math.round(latencyRows.reduce((sum, item) => sum + item.latencyMs, 0) / latencyRows.length)
    : 0
  const reviewed = checkRows.value.filter(
    (item) => item.reviewStatus === '已确认' || item.reviewStatus === '已驳回'
  )
  const adopted = reviewed.filter((item) => item.reviewStatus === '已确认').length
  const adoptionRate = reviewed.length ? (adopted / reviewed.length) * 100 : 0
  const negatives = checkRows.value.filter(
    (item) => item.feedbackTag && NEGATIVE_TAGS.includes(item.feedbackTag)
  ).length
  return [
    {
      label: '输入 / 输出契约完整性',
      basis: '依据模型登记的输入契约与输出契约字段',
      state: model.inputContract && model.outputContract ? '通过' : '待补充',
      detail:
        model.inputContract && model.outputContract
          ? '量纲、来源标识、时间语义与结论字段齐备'
          : '契约字段缺失，需补齐后评测'
    },
    {
      label: '绑定版本一致性',
      basis: '依据关联应用的版本快照与模型当前版本比对',
      state: !boundApps.length ? '待补充' : lagged.length ? '关注' : '通过',
      detail: !boundApps.length
        ? '尚未绑定智能应用，无版本快照可比'
        : lagged.length
          ? `${lagged.length} 个应用版本滞后于 ${model.version}`
          : `${boundApps.length} 个应用均绑定 ${model.version}`
    },
    {
      label: '测试数据集覆盖',
      basis: '依据测试数据集用例步骤中引用该模型关联应用的步数',
      state: checkExpectedTotal.value ? '通过' : '待补充',
      detail: checkExpectedTotal.value
        ? `命中 ${checkDatasetHits.value.length} 条数据集 / ${checkExpectedTotal.value} 步用例`
        : '未被任何测试数据集引用，评测无基准'
    },
    {
      label: '推理耗时基线',
      basis: '依据近期研判记录实测均值与登记基线的 ±20% 偏差',
      state: !avgLatency
        ? '待补充'
        : Math.abs(avgLatency - model.latencyMs) > model.latencyMs * 0.2
          ? '关注'
          : '通过',
      detail: avgLatency
        ? `实测均值 ${avgLatency} ms / 登记基线 ${model.latencyMs} ms`
        : '暂无运行样本，需在测试数据集页执行回归'
    },
    {
      label: '人工复核反馈',
      basis: '依据研判记录的人工复核结论与反馈标签分布',
      state: !reviewed.length ? '待补充' : negatives || adoptionRate < 80 ? '关注' : '通过',
      detail: reviewed.length
        ? `已复核 ${reviewed.length} 条，采纳率 ${adoptionRate.toFixed(1)}%，负面反馈 ${negatives} 条`
        : '暂无已复核样本，无法评估结论是否被业务采信'
    },
    {
      label: '生命周期阶段',
      basis: '依据模型资产当前阶段是否允许被智能应用调用',
      state: model.status === '已发布' ? '通过' : '关注',
      detail: model.status === '已发布' ? '已发布，可供智能应用调用' : `${model.status}，暂不可调用`
    }
  ]
})

const checkConcernCount = computed(
  () => checkItems.value.filter((item) => item.state !== '通过').length
)
const checkConclusion = computed(() =>
  checkConcernCount.value
    ? `存在 ${checkConcernCount.value} 项需关注 / 待补充，建议先补齐评测依据或登记新版本后再发布`
    : '校验通过，可作为已发布版本供智能应用调用'
)

/** 模型维度的复核反馈分布：反馈标签不只进采纳率，也要能驱动模型迭代 */
const modelFeedback = computed(() => {
  const rows = inferences.value.filter((item) => item.modelName === activeModel.value?.modelName)
  const reviewed = rows.filter(
    (item) => item.reviewStatus === '已确认' || item.reviewStatus === '已驳回'
  )
  const adopted = reviewed.filter((item) => item.reviewStatus === '已确认').length
  const tags: Record<string, number> = {}
  rows.forEach((item) => {
    if (item.feedbackTag) tags[item.feedbackTag] = (tags[item.feedbackTag] || 0) + 1
  })
  return {
    total: rows.length,
    reviewed: reviewed.length,
    adoptionRate: reviewed.length ? Number(((adopted / reviewed.length) * 100).toFixed(1)) : 0,
    tags,
    negatives: rows.filter((item) => item.feedbackTag && NEGATIVE_TAGS.includes(item.feedbackTag))
      .length
  }
})

const iterationHint = computed(() => {
  const fb = modelFeedback.value
  if (!fb.total) return '暂无运行样本，建议先在测试数据集页执行回归，产生评测与复核依据。'
  if (fb.negatives || (fb.reviewed && fb.adoptionRate < 80)) {
    return `存在 ${fb.negatives} 条负面反馈、采纳率 ${fb.adoptionRate}%，建议据此登记新版本并重新评测。`
  }
  return '近期反馈平稳，可维持当前已发布版本；如需迭代仍可登记新版本。'
})

/**
 * 运行指标层：调用量、置信度等只在运行后由研判记录呈现，只读。
 * 与「配置参数（人工维护）」「评测基准（离线评测登记）」严格分层，不在资产上手工编辑。
 */
const modelRuntime = computed(() => {
  const model = activeModel.value
  if (!model) return { invokeTotal: 0, inferenceCount: 0, avgConfidence: 0 }
  const rows = inferences.value.filter((item) => item.modelName === model.modelName)
  const valid = rows.filter((item) => item.reviewStatus !== '已驳回')
  const invokeTotal = apps.value
    .filter((item) => item.modelId === model.id)
    .reduce((sum, item) => sum + item.invokeCount, 0)
  return {
    invokeTotal,
    inferenceCount: rows.length,
    avgConfidence: valid.length
      ? Number((valid.reduce((sum, item) => sum + item.confidence, 0) / valid.length).toFixed(1))
      : 0
  }
})

const iterationReason = computed(() => {
  const fb = modelFeedback.value
  return `依据人工复核反馈迭代：负面反馈 ${fb.negatives} 条，采纳率 ${fb.adoptionRate}%，补充样本后重新评测发布`
})

const activeChanges = computed(() =>
  modelChanges.value.filter((item) => item.modelId === activeModel.value?.id)
)

const { tableRegister, tableState, tableMethods } = useTable({
  fetchDataApi: async () => {
    const { currentPage, pageSize } = tableState
    const res = await getAiModelListApi({
      pageIndex: unref(currentPage),
      pageSize: unref(pageSize),
      ...unref(searchParams)
    })
    return { list: res?.data?.list ?? [], total: res?.data?.total ?? 0 }
  }
})

const { loading, dataList, total, currentPage, pageSize } = tableState
const { getList } = tableMethods

const crudSchemas = reactive<CrudSchema[]>([
  { field: 'index', label: '序号', type: 'index', width: '70px', search: { hidden: true } },
  {
    field: 'keyword',
    label: '模型名称/编码',
    search: {
      component: 'Input',
      colProps: AI_SEARCH_COL,
      componentProps: {
        clearable: true,
        placeholder: '请输入模型名称或编码',
        style: { width: '100%' }
      }
    },
    table: { hidden: true }
  },
  {
    field: 'status',
    label: UI.modelStage,
    search: {
      component: 'Select',
      colProps: AI_SEARCH_COL,
      componentProps: {
        options: aiModelStageOptions,
        clearable: true,
        placeholder: '全部',
        style: { width: '100%' }
      }
    },
    table: {
      minWidth: 90,
      slots: {
        default: ({ row }: { row: AiModelItem }) => (
          <ElTag size="small" effect="dark" round type={modelStageTagType(row.status)}>
            {row.status}
          </ElTag>
        )
      }
    }
  },
  {
    field: 'modelName',
    label: '模型名称',
    search: { hidden: true },
    table: { minWidth: 150, showOverflowTooltip: true }
  },
  {
    field: 'modelType',
    label: '模型类型',
    search: { hidden: true },
    table: { minWidth: 100 }
  },
  {
    field: 'version',
    label: UI.version,
    search: { hidden: true },
    table: { minWidth: 84 }
  },
  {
    field: 'accuracy',
    label: '准确率',
    search: { hidden: true },
    table: {
      minWidth: 130,
      slots: {
        default: ({ row }: { row: AiModelItem }) => (
          <div class="ai-cell-confidence">
            <ElProgress
              percentage={row.accuracy}
              stroke-width={8}
              color="#67c23a"
              show-text={false}
            />
            <span>{`${row.accuracy.toFixed(1)}%`}</span>
          </div>
        )
      }
    }
  },
  {
    field: 'relatedAppIds',
    label: '关联应用',
    search: { hidden: true },
    table: {
      minWidth: 90,
      align: 'center',
      slots: { default: ({ row }: { row: AiModelItem }) => `${row.relatedAppIds.length} 个` }
    }
  },
  {
    field: 'action',
    label: '操作',
    search: { hidden: true },
    table: {
      width: 250,
      fixed: 'right',
      slots: {
        default: ({ row }: { row: AiModelItem }) => (
          <>
            <BaseButton type="success" onClick={() => openDetail(row)}>
              {UI.detail}
            </BaseButton>
            <BaseButton class="ml-8px" onClick={() => openCheck(row)}>
              {UI.modelValidate}
            </BaseButton>
            <BaseButton class="ml-8px" onClick={() => openEdit(row)}>
              编辑
            </BaseButton>
            <BaseButton type="primary" class="ml-8px" onClick={() => openChange(row)}>
              维护
            </BaseButton>
          </>
        )
      }
    }
  }
])

const { allSchemas } = useCrudSchemas(crudSchemas)

/** keep-alive 缓存页跨页返回时重拉资产与复核数据，避免与能力总览/应用目录状态脱节 */
const wasDeactivated = ref(false)
onMounted(loadAll)
onDeactivated(() => {
  wasDeactivated.value = true
})
onActivated(() => {
  if (wasDeactivated.value) loadAll()
})
</script>

<template>
  <ContentWrap>
    <Search :schema="allSchemas.searchSchema" @search="setSearchParams" @reset="setSearchParams" />
    <div class="mb-10px">
      <BaseButton type="primary" @click="openEdit(null)">新增模型</BaseButton>
      <BaseButton class="ml-8px" @click="loadAll">{{ UI.refresh }}</BaseButton>
      <span class="ai-model-tip">
        模型数据分三层：配置参数（人工维护的静态登记）→ 评测基准（离线评测登记，含准确率 / 召回率 /
        耗时）→ 运行指标（置信度、调用量等运行后由研判记录呈现，只读）。
        版本与生命周期走行内「维护」，配置与基准走行内「编辑」，变更全部留痕。
      </span>
    </div>
    <Table
      v-model:currentPage="currentPage"
      v-model:pageSize="pageSize"
      :columns="allSchemas.tableColumns"
      :data="dataList"
      :loading="loading"
      :pagination="{ total }"
      @register="tableRegister"
    />

    <ElDrawer v-model="drawerVisible" title="算法模型资产详情" size="600px">
      <template v-if="activeModel">
        <div class="ai-model-head">
          <ElTag type="primary" effect="light">{{ activeModel.modelCode }}</ElTag>
          <ElTag effect="light">{{ activeModel.modelType }}</ElTag>
          <ElTag :type="modelStageTagType(activeModel.status)" effect="dark" round>
            {{ activeModel.status }}
          </ElTag>
          <ElTag effect="light">{{ activeModel.version }}</ElTag>
        </div>
        <ElDescriptions :column="1" border size="small">
          <ElDescriptionsItem label="模型名称">{{ activeModel.modelName }}</ElDescriptionsItem>
          <ElDescriptionsItem label="模型编码">{{ activeModel.modelCode }}</ElDescriptionsItem>
          <ElDescriptionsItem label="模型类型">{{ activeModel.modelType }}</ElDescriptionsItem>
          <ElDescriptionsItem label="生命周期">{{ activeModel.status }}</ElDescriptionsItem>
          <ElDescriptionsItem label="当前版本">{{ activeModel.version }}</ElDescriptionsItem>
          <ElDescriptionsItem label="负责人">{{
            activeModel.owner || '未指定'
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="更新时间">{{ activeModel.updatedAt }}</ElDescriptionsItem>
          <ElDescriptionsItem label="模型说明">{{ activeModel.description }}</ElDescriptionsItem>
        </ElDescriptions>

        <div class="ai-model-block">
          <div class="ai-model-block__title">
            接入配置 · 配置参数
            <span class="ai-model-block__note">人工维护的静态登记，演示用，不真实发起调用</span>
          </div>
          <ElDescriptions :column="1" border size="small">
            <ElDescriptionsItem label="供应商">{{
              activeModel.provider || '未登记'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="接入方式">{{
              activeModel.accessMode || '未登记'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="接入链接">{{
              activeModel.accessUrl || '未登记'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="认证密钥">{{
              activeModel.apiKey || '未登记'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="最大 Token 数量">{{
              activeModel.maxTokens ?? '—'
            }}</ElDescriptionsItem>
          </ElDescriptions>
        </div>

        <div class="ai-model-block">
          <div class="ai-model-block__title">
            评测基准
            <span class="ai-model-block__note">离线评测登记，行内「编辑」维护</span>
          </div>
          <ElDescriptions :column="1" border size="small">
            <ElDescriptionsItem label="评测基准">{{
              activeModel.evalDatasetRef || '尚未绑定测试数据集'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="准确率（评测基准）"
              >{{ activeModel.accuracy.toFixed(1) }}%</ElDescriptionsItem
            >
            <ElDescriptionsItem label="召回率（评测基准）"
              >{{ activeModel.recall.toFixed(1) }}%</ElDescriptionsItem
            >
            <ElDescriptionsItem label="平均推理耗时"
              >{{ activeModel.latencyMs }} ms</ElDescriptionsItem
            >
            <ElDescriptionsItem label="输入契约">{{
              activeModel.inputContract
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="输出契约">{{
              activeModel.outputContract
            }}</ElDescriptionsItem>
          </ElDescriptions>
        </div>

        <div class="ai-model-block">
          <div class="ai-model-block__title">
            运行指标
            <span class="ai-model-block__note">运行后由研判记录呈现，只读，不在资产上编辑</span>
          </div>
          <ElDescriptions :column="1" border size="small">
            <ElDescriptionsItem label="累计调用量">{{
              modelRuntime.invokeTotal
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="研判记录">{{
              modelRuntime.inferenceCount
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="平均置信度">{{
              modelRuntime.inferenceCount ? `${modelRuntime.avgConfidence}%` : '暂无运行样本'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="关联应用"
              >{{ activeModel.relatedAppIds.length }} 个</ElDescriptionsItem
            >
            <ElDescriptionsItem label="复核反馈">
              已复核 {{ modelFeedback.reviewed }} 条 · 采纳率
              {{ modelFeedback.reviewed ? `${modelFeedback.adoptionRate}%` : '—' }}
            </ElDescriptionsItem>
            <ElDescriptionsItem v-if="Object.keys(modelFeedback.tags).length" label="反馈标签">
              <ElTag
                v-for="(count, tag) in modelFeedback.tags"
                :key="tag"
                size="small"
                effect="light"
                class="mr-6px"
              >
                {{ tag }} {{ count }}
              </ElTag>
            </ElDescriptionsItem>
          </ElDescriptions>
        </div>

        <div class="ai-model-block">
          <div class="ai-model-block__title">反馈回流 · 迭代建议</div>
          <p>{{ iterationHint }}</p>
          <ElButton
            size="small"
            type="primary"
            plain
            @click="openChange(activeModel, undefined, iterationReason)"
          >
            登记新版本
          </ElButton>
        </div>

        <div class="ai-model-block">
          <div class="ai-model-block__title">{{ UI.modelChange }}</div>
          <div v-if="activeChanges.length" class="ai-model-changes">
            <div v-for="item in activeChanges" :key="item.id" class="ai-model-changes__row">
              <div class="ai-model-changes__head">
                <strong>{{ item.action }}</strong>
                <span>{{ item.fromVersion }} → {{ item.toVersion }}</span>
                <ElTag size="small" effect="light">{{ item.toStage }}</ElTag>
                <span class="ai-model-changes__time">{{ item.changedAt }}</span>
              </div>
              <p>原因：{{ item.reason }}</p>
              <p class="ai-model-changes__meta">
                操作人 {{ item.operator }} · 评测依据 {{ item.datasetRef || '未指定' }} · 同步应用
                {{ item.affectedAppCount }} 个
              </p>
            </div>
          </div>
          <p v-else class="ai-model-block__empty">
            暂无变更记录，可通过「{{ UI.modelPublish }}」登记版本发布或阶段流转。
          </p>
        </div>
      </template>
    </ElDrawer>

    <ElDialog v-model="checkVisible" width="720px">
      <template #header>
        <span>模型校验 · {{ checkTarget?.modelName }} {{ checkTarget?.version }}</span>
      </template>
      <template v-if="checkTarget">
        <div class="ai-check-target">
          <span
            >校验对象：{{ checkTarget.modelCode }} · {{ checkTarget.modelName }}
            {{ checkTarget.version }}</span
          >
          <ElTag :type="modelStageTagType(checkTarget.status)" size="small" effect="dark" round>
            {{ checkTarget.status }}
          </ElTag>
          <span>负责人 {{ checkTarget.owner || '未指定' }}</span>
        </div>
        <div class="ai-check-model">
          <span class="ai-check-list__label">切换校验对象</span>
          <ElSelect v-model="checkModelId" style="width: 100%">
            <ElOption
              v-for="model in allModels"
              :key="model.id"
              :label="`${model.modelName} ${model.version}`"
              :value="model.id"
            />
          </ElSelect>
        </div>

        <div class="ai-check-list">
          <div v-for="item in checkItems" :key="item.label" class="ai-check-list__row">
            <span class="ai-check-list__label">{{ item.label }}</span>
            <ElTag
              size="small"
              effect="light"
              :type="item.state === '通过' ? 'success' : item.state === '关注' ? 'warning' : 'info'"
            >
              {{ item.state }}
            </ElTag>
            <span class="ai-check-list__value"> {{ item.basis }}；判定：{{ item.detail }} </span>
          </div>
        </div>

        <div class="ai-check-dataset">
          <div class="ai-check-dataset__title">
            校验依据 · 测试数据集回归（命中 {{ checkDatasetHits.length }} 条数据集 /
            {{ checkExpectedTotal }} 步用例）
          </div>
          <div v-for="item in checkDatasetHits" :key="item.code" class="ai-check-list__row">
            <span class="ai-check-list__label">{{ item.code }}</span>
            <ElTag size="small" effect="light" type="primary">{{ item.hitSteps.length }} 步</ElTag>
            <span class="ai-check-list__value">{{ item.name }}</span>
          </div>
          <p v-if="!checkDatasetHits.length" class="ai-check-list__hint">
            当前模型未被任何测试数据集引用，可先在测试数据集页补充对应用例。
          </p>
          <p class="ai-check-list__hint">
            已回归 {{ checkRegression.total }} 步，其中
            {{ checkRegression.pending }} 步待人工复核；研判记录
            {{ checkRows.length }} 条。是否符合预期以人工复核结论为准，
            未执行回归时可到「测试数据集」页一键试运行。
          </p>
        </div>

        <div
          class="ai-check-conclusion"
          :class="{ 'ai-check-conclusion--warn': checkConcernCount }"
        >
          <strong>校验结论</strong>
          <span>{{ checkConclusion }}</span>
        </div>
        <p class="ai-check-list__hint"
          >校验基于演示态样本与登记元数据，用于内部演示，不代表现场效能。</p
        >
      </template>
      <template #footer>
        <ElButton @click="checkVisible = false">关闭</ElButton>
        <ElButton v-if="checkTarget" type="primary" @click="openChange(checkTarget, undefined)">
          去维护该模型
        </ElButton>
      </template>
    </ElDialog>

    <AiModelChangeDialog
      v-if="changeVisible"
      v-model="changeVisible"
      :model="changeModel"
      :playbooks="playbooks"
      :initial-action="changeInitialAction"
      :preset-reason="changePresetReason"
      @success="loadAll"
    />

    <AiModelEditDialog
      v-if="editVisible"
      v-model="editVisible"
      :model="editModel"
      :playbooks="playbooks"
      :model-types="modelTypeOptions"
      @success="loadAll"
    />
  </ContentWrap>
</template>

<style scoped lang="less">
.ai-model-tip {
  margin-left: 12px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.6;
}

.ai-model-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.ai-model-block {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed var(--el-border-color-lighter);

  &__title {
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin-bottom: 8px;
    color: var(--el-text-color-primary);
    font-size: 13px;
    font-weight: 500;
  }

  &__note {
    color: var(--el-text-color-secondary);
    font-size: 12px;
    font-weight: 400;
  }

  &__empty {
    margin: 8px 0 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  p {
    margin: 0 0 10px;
    color: var(--el-text-color-regular);
    font-size: 12px;
    line-height: 1.6;
  }
}

.ai-model-changes {
  overflow: hidden;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;

  &__row {
    padding: 10px 12px;
    border-bottom: 1px solid var(--el-border-color-lighter);
    font-size: 12px;

    &:last-child {
      border-bottom: 0;
    }

    p {
      margin: 6px 0 0;
      color: var(--el-text-color-regular);
    }
  }

  &__head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    color: var(--el-text-color-primary);
  }

  &__time {
    margin-left: auto;
    color: var(--el-text-color-secondary);
  }

  .ai-model-changes__meta {
    color: var(--el-text-color-secondary);
  }
}

.ai-check-target {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
  font-size: 12px;
}

.ai-check-model {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.ai-check-dataset {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--el-border-color-lighter);

  &__title {
    margin-bottom: 8px;
    color: var(--el-text-color-primary);
    font-size: 13px;
    font-weight: 500;
  }
}

.ai-check-conclusion {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--el-color-success-light-9);
  color: var(--el-text-color-regular);
  font-size: 12px;

  &--warn {
    background: var(--el-color-warning-light-9);
  }

  strong {
    flex-shrink: 0;
    color: var(--el-text-color-primary);
  }
}

.ai-check-list {
  &__row {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 8px 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
    font-size: 13px;
  }

  &__label {
    width: 150px;
    flex-shrink: 0;
    color: var(--el-text-color-regular);
    line-height: 1.6;
  }

  &__value {
    flex: 1;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.6;
  }

  &__hint {
    margin: 12px 0 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.6;
  }
}

:deep(.ai-cell-confidence) {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;

  .el-progress {
    flex: 1;
  }
}
</style>
