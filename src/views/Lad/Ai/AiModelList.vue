<script setup lang="tsx">
import { computed, onMounted, reactive, ref, unref } from 'vue'
import {
  ElDescriptions,
  ElDescriptionsItem,
  ElDialog,
  ElDrawer,
  ElOption,
  ElSelect,
  ElTag,
  ElProgress
} from 'element-plus'
import { ContentWrap } from '@/components/ContentWrap'
import { Search } from '@/components/Search'
import { Table } from '@/components/Table'
import { BaseButton } from '@/components/Button'
import { useTable } from '@/hooks/web/useTable'
import { CrudSchema, useCrudSchemas } from '@/hooks/web/useCrudSchemas'
import { getAiInferenceListApi, getAiModelListApi, getAiPlaybookListApi } from '@/api/lad/ai'
import type { AiInferenceItem, AiModelItem, AiPlaybookItem } from '@/api/lad/ai'
import { AI_SEARCH_COL, UI, aiStatusOptions } from './aiConstants'
import { allOption } from '../shared/ladOptionConstants'

defineOptions({ name: 'LadAiModelList' })

const searchParams = ref<Recordable>({})
const drawerVisible = ref(false)
const activeModel = ref<AiModelItem | null>(null)
const checkVisible = ref(false)
const allModels = ref<AiModelItem[]>([])
const playbooks = ref<AiPlaybookItem[]>([])
const inferences = ref<AiInferenceItem[]>([])
const checkModelId = ref('')

const setSearchParams = (params: Recordable) => {
  searchParams.value = {
    keyword: params.keyword?.trim() || undefined,
    status: !params.status || params.status === allOption.value ? undefined : params.status
  }
  currentPage.value = 1
  getList()
}

const openDetail = async (row: AiModelItem) => {
  activeModel.value = row
  drawerVisible.value = true
  await loadInferences()
}

async function loadMeta() {
  const [modelRes, pbRes] = await Promise.all([
    getAiModelListApi({ pageIndex: 1, pageSize: 100 }),
    getAiPlaybookListApi()
  ])
  allModels.value = modelRes.data.list
  playbooks.value = pbRes.data
}

async function loadInferences() {
  const res = await getAiInferenceListApi({ pageIndex: 1, pageSize: 200 })
  inferences.value = res.data.list
}

const openCheck = async () => {
  checkModelId.value = activeModel.value?.id || allModels.value[0]?.id || ''
  await loadInferences()
  checkVisible.value = true
}

/** 当前校验对象命中的测试数据集与用例步骤，让「校验」与数据集口径一致 */
const checkModel = computed(
  () => allModels.value.find((item) => item.id === checkModelId.value) || null
)
const checkDatasetHits = computed(() => {
  const model = checkModel.value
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
const checkRegression = computed(() => {
  const appIds = checkModel.value?.relatedAppIds ?? []
  const rows = inferences.value.filter(
    (item) => appIds.includes(item.appId) && item.triggerSource === '测试数据集'
  )
  return {
    total: rows.length,
    pending: rows.filter((item) => item.reviewStatus === '待复核').length
  }
})

/** 模型维度的复核反馈分布：反馈标签不只进采纳率，也要能在模型资产上被看到 */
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
    adoptionRate: reviewed.length ? ((adopted / reviewed.length) * 100).toFixed(1) : '—',
    tags
  }
})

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
    label: '状态',
    search: {
      component: 'Select',
      colProps: AI_SEARCH_COL,
      componentProps: {
        options: aiStatusOptions,
        clearable: true,
        placeholder: '全部',
        style: { width: '100%' }
      }
    },
    table: {
      minWidth: 84,
      slots: {
        default: ({ row }: { row: AiModelItem }) => (
          <ElTag
            size="small"
            effect="dark"
            round
            type={row.status === '运行中' ? 'success' : 'info'}
          >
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
            <span>{`${row.accuracy}%`}</span>
          </div>
        )
      }
    }
  },
  {
    field: 'recall',
    label: '召回率',
    search: { hidden: true },
    table: { minWidth: 90, slots: { default: ({ row }: { row: AiModelItem }) => `${row.recall}%` } }
  },
  {
    field: 'latencyMs',
    label: '推理耗时',
    search: { hidden: true },
    table: {
      minWidth: 100,
      slots: { default: ({ row }: { row: AiModelItem }) => `${row.latencyMs} ms` }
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
      width: 100,
      fixed: 'right',
      slots: {
        default: ({ row }: { row: AiModelItem }) => (
          <BaseButton type="success" onClick={() => openDetail(row)}>
            详情
          </BaseButton>
        )
      }
    }
  }
])

const { allSchemas } = useCrudSchemas(crudSchemas)

onMounted(() => {
  getList()
  loadMeta()
  loadInferences()
})
</script>

<template>
  <ContentWrap>
    <Search :schema="allSchemas.searchSchema" @search="setSearchParams" @reset="setSearchParams" />
    <div class="mb-10px">
      <BaseButton type="primary" @click="openCheck">{{ UI.modelCheck }}</BaseButton>
      <BaseButton class="ml-8px" @click="getList">{{ UI.refresh }}</BaseButton>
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

    <ElDrawer v-model="drawerVisible" title="算法模型详情" size="560px">
      <template v-if="activeModel">
        <div class="ai-model-head">
          <ElTag type="primary" effect="light">{{ activeModel.modelCode }}</ElTag>
          <ElTag effect="light">{{ activeModel.modelType }}</ElTag>
          <ElTag :type="activeModel.status === '运行中' ? 'success' : 'info'" effect="dark" round>
            {{ activeModel.status }}
          </ElTag>
        </div>
        <ElDescriptions :column="1" border size="small">
          <ElDescriptionsItem label="模型名称">{{ activeModel.modelName }}</ElDescriptionsItem>
          <ElDescriptionsItem label="模型编码">{{ activeModel.modelCode }}</ElDescriptionsItem>
          <ElDescriptionsItem label="模型类型">{{ activeModel.modelType }}</ElDescriptionsItem>
          <ElDescriptionsItem label="版本">{{ activeModel.version }}</ElDescriptionsItem>
          <ElDescriptionsItem label="准确率">{{ activeModel.accuracy }}%</ElDescriptionsItem>
          <ElDescriptionsItem label="召回率">{{ activeModel.recall }}%</ElDescriptionsItem>
          <ElDescriptionsItem label="平均推理耗时"
            >{{ activeModel.latencyMs }} ms</ElDescriptionsItem
          >
          <ElDescriptionsItem label="关联应用"
            >{{ activeModel.relatedAppIds.length }} 个</ElDescriptionsItem
          >
          <ElDescriptionsItem label="更新时间">{{ activeModel.updatedAt }}</ElDescriptionsItem>
          <ElDescriptionsItem label="输入契约">{{ activeModel.inputContract }}</ElDescriptionsItem>
          <ElDescriptionsItem label="输出契约">{{ activeModel.outputContract }}</ElDescriptionsItem>
          <ElDescriptionsItem label="模型说明">{{ activeModel.description }}</ElDescriptionsItem>
          <ElDescriptionsItem label="复核反馈">
            共 {{ modelFeedback.total }} 条研判 · 已复核 {{ modelFeedback.reviewed }} 条 · 采纳率
            {{ modelFeedback.adoptionRate }}%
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
      </template>
    </ElDrawer>

    <ElDialog v-model="checkVisible" title="模型校验" width="620px">
      <div class="ai-check-model">
        <span class="ai-check-list__label">校验对象</span>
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
        <div
          v-for="item in [
            { label: '输入契约完整性', value: '量纲 · 来源标识 · 时间语义齐备' },
            { label: '时间语义一致性', value: '按来源标注，北京时间可对齐' },
            { label: '输出契约一致性', value: '结论 / 置信度 / 证据链字段齐备' },
            { label: '推理耗时基线', value: '抽样 200 次，均在基线范围内' }
          ]"
          :key="item.label"
          class="ai-check-list__row"
        >
          <span class="ai-check-list__label">{{ item.label }}</span>
          <ElTag type="success" size="small" effect="light">通过</ElTag>
          <span class="ai-check-list__value">{{ item.value }}</span>
        </div>
      </div>

      <div class="ai-check-dataset">
        <div class="ai-check-dataset__title">
          测试数据集回归 · 命中 {{ checkDatasetHits.length }} 条数据集 / {{ checkExpectedTotal }}
          步用例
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
          已回归 {{ checkRegression.total }} 步，其中 {{ checkRegression.pending }}
          步待人工复核；是否符合预期以人工复核结论为准，未执行回归时可到「测试数据集」页一键试运行。
        </p>
      </div>
      <p class="ai-check-list__hint">校验基于演示态样本，用于内部演示，不代表现场效能。</p>
    </ElDialog>
  </ContentWrap>
</template>

<style scoped lang="less">
.ai-model-head {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.ai-check-model {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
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

.ai-check-list {
  &__row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
    font-size: 13px;
  }

  &__label {
    width: 130px;
    flex-shrink: 0;
    color: var(--el-text-color-regular);
  }

  &__value {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__hint {
    margin: 12px 0 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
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
