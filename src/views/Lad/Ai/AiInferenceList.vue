<script setup lang="tsx">
import { onActivated, onDeactivated, onMounted, reactive, ref, unref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ElAlert,
  ElDescriptions,
  ElDescriptionsItem,
  ElDrawer,
  ElProgress,
  ElTag
} from 'element-plus'
import { ContentWrap } from '@/components/ContentWrap'
import { Search } from '@/components/Search'
import { Table } from '@/components/Table'
import { BaseButton } from '@/components/Button'
import { useTable } from '@/hooks/web/useTable'
import { CrudSchema, useCrudSchemas } from '@/hooks/web/useCrudSchemas'
import { getAiAppListApi, getAiInferenceListApi } from '@/api/lad/ai'
import type { AiInferenceItem } from '@/api/lad/ai'
import {
  AI_SEARCH_COL,
  UI,
  aiAppOptions,
  aiReviewOptions,
  aiStageOptions,
  aiTriggerSourceOptions,
  reviewTagType
} from './aiConstants'
import AiEvidenceChain from './components/AiEvidenceChain.vue'
import AiReviewDialog from './components/AiReviewDialog.vue'
import { allOption } from '../shared/ladOptionConstants'

defineOptions({ name: 'LadAiInferenceList' })

const route = useRoute()
const router = useRouter()
const searchParams = ref<Recordable>({})
const routeFilterText = ref('')
const drawerVisible = ref(false)
const activeRow = ref<AiInferenceItem | null>(null)
const reviewVisible = ref(false)
const reviewRow = ref<AiInferenceItem | null>(null)
const appOptions = ref(allOption.value ? [allOption] : [])

const openReview = (row: AiInferenceItem) => {
  reviewRow.value = row
  reviewVisible.value = true
}

const setSearchParams = (params: Recordable, preserveRoute = false) => {
  if (!preserveRoute) {
    routeFilterText.value = ''
    if (Object.keys(route.query).length) router.replace({ path: route.path })
  }
  const range = params.timeRange as string[] | undefined
  searchParams.value = {
    keyword: params.keyword?.trim() || undefined,
    appId: !params.appId || params.appId === allOption.value ? undefined : params.appId,
    stage: !params.stage || params.stage === allOption.value ? undefined : params.stage,
    reviewStatus:
      !params.reviewStatus || params.reviewStatus === allOption.value
        ? undefined
        : params.reviewStatus,
    triggerSource:
      !params.triggerSource || params.triggerSource === allOption.value
        ? undefined
        : params.triggerSource,
    startTime: range?.[0],
    endTime: range?.[1]
  }
  currentPage.value = 1
  getList()
}

const openDetail = (row: AiInferenceItem) => {
  activeRow.value = row
  drawerVisible.value = true
}

const { tableRegister, tableState, tableMethods } = useTable({
  fetchDataApi: async () => {
    const { currentPage, pageSize } = tableState
    const res = await getAiInferenceListApi({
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
    label: '目标/结论关键词',
    search: {
      component: 'Input',
      colProps: AI_SEARCH_COL,
      componentProps: {
        clearable: true,
        placeholder: '目标ID / 事件ID / 结论关键词',
        style: { width: '100%' }
      }
    },
    table: { hidden: true }
  },
  {
    field: 'appId',
    label: '调用应用',
    search: {
      component: 'Select',
      colProps: AI_SEARCH_COL,
      componentProps: {
        options: appOptions,
        clearable: true,
        filterable: true,
        placeholder: '全部',
        style: { width: '100%' }
      }
    },
    table: { hidden: true }
  },
  {
    field: 'stage',
    label: '业务环节',
    search: {
      component: 'Select',
      colProps: AI_SEARCH_COL,
      componentProps: {
        options: aiStageOptions,
        clearable: true,
        placeholder: '全部',
        style: { width: '100%' }
      }
    },
    table: { hidden: true }
  },
  {
    field: 'reviewStatus',
    label: UI.reviewStatus,
    search: {
      component: 'Select',
      colProps: AI_SEARCH_COL,
      componentProps: {
        options: aiReviewOptions,
        clearable: true,
        placeholder: '全部',
        style: { width: '100%' }
      }
    },
    table: {
      minWidth: 90,
      slots: {
        default: ({ row }: { row: AiInferenceItem }) => (
          <ElTag size="small" effect="light" type={reviewTagType(row.reviewStatus)}>
            {row.reviewStatus}
          </ElTag>
        )
      }
    }
  },
  {
    field: 'triggerSource',
    label: UI.triggerSource,
    search: {
      component: 'Select',
      colProps: AI_SEARCH_COL,
      componentProps: {
        options: aiTriggerSourceOptions,
        clearable: true,
        placeholder: '全部',
        style: { width: '100%' }
      }
    },
    table: { hidden: true }
  },
  {
    field: 'timeRange',
    label: '研判时间',
    search: {
      component: 'DatePicker',
      colProps: AI_SEARCH_COL,
      componentProps: {
        type: 'datetimerange',
        valueFormat: 'YYYY-MM-DD HH:mm:ss',
        startPlaceholder: '开始时间',
        endPlaceholder: '结束时间',
        style: { width: '100%' }
      }
    },
    table: { hidden: true }
  },
  {
    field: 'inferredAt',
    label: UI.inferredAt,
    search: { hidden: true },
    table: { minWidth: 140 }
  },
  {
    field: 'targetId',
    label: UI.targetId,
    search: { hidden: true },
    table: { minWidth: 120, showOverflowTooltip: true }
  },
  {
    field: 'appName',
    label: '调用应用',
    search: { hidden: true },
    table: { minWidth: 130, showOverflowTooltip: true }
  },
  {
    field: 'conclusion',
    label: UI.conclusion,
    search: { hidden: true },
    table: { minWidth: 160, showOverflowTooltip: true }
  },
  {
    field: 'confidence',
    label: UI.confidence,
    search: { hidden: true },
    table: {
      minWidth: 130,
      slots: {
        default: ({ row }: { row: AiInferenceItem }) => (
          <div class="ai-cell-confidence">
            <ElProgress
              percentage={row.confidence}
              stroke-width={8}
              color="#409eff"
              show-text={false}
            />
            <span>{`${row.confidence}%`}</span>
          </div>
        )
      }
    }
  },
  {
    field: 'action',
    label: '操作',
    search: { hidden: true },
    table: {
      width: 150,
      fixed: 'right',
      slots: {
        default: ({ row }: { row: AiInferenceItem }) => (
          <>
            <BaseButton type="success" onClick={() => openDetail(row)}>
              详情
            </BaseButton>
            <BaseButton
              type="primary"
              class="ml-8px"
              disabled={row.reviewStatus !== '待复核'}
              onClick={() => openReview(row)}
            >
              {UI.review}
            </BaseButton>
          </>
        )
      }
    }
  }
])

const { allSchemas } = useCrudSchemas(crudSchemas)

const queryText = (value: unknown) => (typeof value === 'string' ? value : undefined)

function applyRouteFilters() {
  const initial = {
    keyword: queryText(route.query.keyword),
    appId: queryText(route.query.appId),
    stage: queryText(route.query.stage),
    reviewStatus: queryText(route.query.reviewStatus)
  }
  const labels = [
    initial.stage && `环节：${initial.stage}`,
    initial.appId &&
      `应用：${appOptions.value.find((item) => item.value === initial.appId)?.label || initial.appId}`,
    initial.reviewStatus && `状态：${initial.reviewStatus}`,
    initial.keyword && `目标：${initial.keyword}`
  ].filter(Boolean)
  if (!labels.length) return
  setSearchParams(initial, true)
  routeFilterText.value = `已应用能力总览筛选（${labels.join(' / ')}）`
}

function clearRouteFilters() {
  router.replace({ path: route.path })
  setSearchParams({}, true)
}

onMounted(async () => {
  const res = await getAiAppListApi({ pageIndex: 1, pageSize: 100 })
  appOptions.value = aiAppOptions(res.data.list)
  applyRouteFilters()
})

/** keep-alive 缓存页跨页返回时刷新列表，试运行/数据集/复核在其他页产生的记录要及时可见 */
const wasDeactivated = ref(false)
onDeactivated(() => {
  wasDeactivated.value = true
})
onActivated(() => {
  if (wasDeactivated.value) getList()
})
</script>

<template>
  <ContentWrap>
    <Search :schema="allSchemas.searchSchema" @search="setSearchParams" @reset="setSearchParams" />
    <div v-if="routeFilterText" class="ai-inf-route-filter">
      <span>{{ routeFilterText }}</span>
      <BaseButton type="primary" link @click="clearRouteFilters">清除并查看全部</BaseButton>
    </div>
    <div class="mb-10px">
      <BaseButton @click="getList">{{ UI.refresh }}</BaseButton>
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

    <ElDrawer v-model="drawerVisible" title="智能研判记录详情" size="620px">
      <template v-if="activeRow">
        <ElAlert type="success" :closable="false" show-icon title="AI 研判结论">
          <p class="ai-inf-detail__conclusion">{{ activeRow.conclusion }}</p>
        </ElAlert>
        <div class="ai-inf-detail__confidence">
          <span>结论置信度</span>
          <ElProgress :percentage="activeRow.confidence" :stroke-width="10" :show-text="false" />
          <strong>{{ activeRow.confidence }}%</strong>
        </div>
        <ElDescriptions :column="1" border size="small">
          <ElDescriptionsItem label="研判时间">{{ activeRow.inferredAt }}</ElDescriptionsItem>
          <ElDescriptionsItem label="目标ID">{{ activeRow.targetId }}</ElDescriptionsItem>
          <ElDescriptionsItem label="事件ID">{{ activeRow.eventId }}</ElDescriptionsItem>
          <ElDescriptionsItem label="调用应用">{{ activeRow.appName }}</ElDescriptionsItem>
          <ElDescriptionsItem label="推理模型">{{ activeRow.modelName }}</ElDescriptionsItem>
          <ElDescriptionsItem label="推理耗时">{{ activeRow.latencyMs }} ms</ElDescriptionsItem>
          <ElDescriptionsItem label="触发来源">{{ activeRow.triggerSource }}</ElDescriptionsItem>
          <ElDescriptionsItem v-if="activeRow.feedbackTag" label="反馈标签">{{
            activeRow.feedbackTag
          }}</ElDescriptionsItem>
          <ElDescriptionsItem v-if="activeRow.reviewOpinion" label="复核意见">{{
            activeRow.reviewOpinion
          }}</ElDescriptionsItem>
          <ElDescriptionsItem label="输入摘要">{{ activeRow.inputSummary }}</ElDescriptionsItem>
          <ElDescriptionsItem label="人工复核">
            <ElTag size="small" effect="light" :type="reviewTagType(activeRow.reviewStatus)">
              {{ activeRow.reviewStatus }}
            </ElTag>
          </ElDescriptionsItem>
          <ElDescriptionsItem v-if="activeRow.reviewer" label="复核人">{{
            activeRow.reviewer
          }}</ElDescriptionsItem>
          <ElDescriptionsItem v-if="activeRow.reviewedAt" label="复核时间">{{
            activeRow.reviewedAt
          }}</ElDescriptionsItem>
        </ElDescriptions>

        <AiEvidenceChain :items="activeRow.evidence" />
      </template>
    </ElDrawer>

    <AiReviewDialog
      v-if="reviewVisible"
      v-model="reviewVisible"
      :row="reviewRow"
      @success="getList"
    />
  </ContentWrap>
</template>

<style scoped lang="less">
.ai-inf-route-filter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
  padding: 8px 12px;
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 6px;
  background: var(--el-color-primary-light-9);
  color: var(--el-text-color-regular);
  font-size: 12px;
}

.ai-inf-detail {
  &__conclusion {
    margin: 0;
    font-size: 13px;
    line-height: 1.6;
  }

  &__confidence {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 16px 0;
    font-size: 13px;
    color: var(--el-text-color-regular);

    :deep(.el-progress) {
      flex: 1;
    }
  }

  &__title {
    margin: 18px 0 8px;
    font-size: 13px;
    font-weight: 500;
  }

  &__row {
    display: flex;
    gap: 12px;
    padding: 7px 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
    font-size: 12px;
  }

  &__label {
    width: 110px;
    flex-shrink: 0;
    color: var(--el-text-color-secondary);
  }

  &__value {
    flex: 1;
    color: var(--el-text-color-regular);
  }

  &__source {
    color: var(--el-text-color-secondary);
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
