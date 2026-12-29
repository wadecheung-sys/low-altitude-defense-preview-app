<script setup lang="tsx">
import { onActivated, onDeactivated, onMounted, reactive, ref, unref } from 'vue'
import { ElMessage, ElProgress, ElSwitch, ElTag } from 'element-plus'
import { ContentWrap } from '@/components/ContentWrap'
import { Search } from '@/components/Search'
import { Table } from '@/components/Table'
import { BaseButton } from '@/components/Button'
import { useTable } from '@/hooks/web/useTable'
import { CrudSchema, useCrudSchemas } from '@/hooks/web/useCrudSchemas'
import {
  getAiAppListApi,
  getAiModelStageMapApi,
  getAiOverviewApi,
  toggleAiAppApi
} from '@/api/lad/ai'
import type { AiAppItem, AiModelStage, AiOverview } from '@/api/lad/ai'
import AiAppDetailDialog from './components/AiAppDetailDialog.vue'
import AiInferenceRunDialog from './components/AiInferenceRunDialog.vue'
import {
  AI_SEARCH_COL,
  UI,
  aiCategoryOptions,
  aiStageOptions,
  aiStatusOptions
} from './aiConstants'
import { allOption } from '../shared/ladOptionConstants'

defineOptions({ name: 'LadAiAppList' })

const searchParams = ref<Recordable>({})
const detailVisible = ref(false)
const detailApp = ref<AiAppItem | null>(null)
const runVisible = ref(false)
const runSource = ref<'toolbar' | 'app'>('toolbar')
const runAppId = ref<string>()
const togglingId = ref<string | null>(null)
const overview = ref<AiOverview | null>(null)
const modelStages = ref<Record<string, AiModelStage>>({})

async function loadOverview() {
  const [overviewRes, stageRes] = await Promise.all([getAiOverviewApi(), getAiModelStageMapApi()])
  overview.value = overviewRes.data
  modelStages.value = stageRes.data
}

const setSearchParams = (params: Recordable) => {
  const normalize = (value?: string) => (!value || value === allOption.value ? undefined : value)
  searchParams.value = {
    keyword: params.keyword?.trim() || undefined,
    category: normalize(params.category),
    stage: normalize(params.stage),
    status: normalize(params.status)
  }
  currentPage.value = 1
  getList()
}

const openDetail = (row: AiAppItem) => {
  detailApp.value = row
  detailVisible.value = true
}

const openRun = (row?: AiAppItem) => {
  runSource.value = row ? 'app' : 'toolbar'
  runAppId.value = row?.id
  runVisible.value = true
}

async function onToggle(row: AiAppItem, enabled: boolean) {
  togglingId.value = row.id
  try {
    await toggleAiAppApi({ id: row.id, enabled })
    row.status = enabled ? '运行中' : '已停用'
    ElMessage.success(enabled ? '智能应用已启用' : '智能应用已停用')
    loadOverview()
  } catch {
    getList()
  } finally {
    togglingId.value = null
  }
}

const { tableRegister, tableState, tableMethods } = useTable({
  fetchDataApi: async () => {
    const { currentPage, pageSize } = tableState
    const res = await getAiAppListApi({
      pageIndex: unref(currentPage),
      pageSize: unref(pageSize),
      ...unref(searchParams)
    })
    return { list: res?.data?.list ?? [], total: res?.data?.total ?? 0 }
  }
})

const { loading, dataList, total, currentPage, pageSize } = tableState
const { getList } = tableMethods

const refresh = () => {
  getList()
  loadOverview()
}

const crudSchemas = reactive<CrudSchema[]>([
  { field: 'index', label: '序号', type: 'index', width: '70px', search: { hidden: true } },
  {
    field: 'keyword',
    label: '应用名称/编码',
    search: {
      component: 'Input',
      colProps: AI_SEARCH_COL,
      componentProps: {
        clearable: true,
        placeholder: '请输入应用名称或编码',
        style: { width: '100%' }
      }
    },
    table: { hidden: true }
  },
  {
    field: 'category',
    label: UI.category,
    search: {
      component: 'Select',
      colProps: AI_SEARCH_COL,
      componentProps: {
        options: aiCategoryOptions,
        clearable: true,
        placeholder: '全部',
        style: { width: '100%' }
      }
    },
    table: {
      minWidth: 90,
      slots: {
        default: ({ row }: { row: AiAppItem }) => (
          <ElTag size="small" effect="light" type="primary">
            {row.category}
          </ElTag>
        )
      }
    }
  },
  {
    field: 'stage',
    label: UI.stage,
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
    table: { minWidth: 76, align: 'center' }
  },
  {
    field: 'status',
    label: UI.status,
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
        default: ({ row }: { row: AiAppItem }) => (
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
    field: 'appName',
    label: UI.appName,
    search: { hidden: true },
    table: { minWidth: 150, showOverflowTooltip: true }
  },
  {
    field: 'confidence',
    label: UI.confidence,
    search: { hidden: true },
    table: {
      minWidth: 130,
      slots: {
        default: ({ row }: { row: AiAppItem }) => (
          <div class="ai-cell-confidence">
            <ElProgress
              percentage={row.confidence}
              stroke-width={8}
              color="#409eff"
              show-text={false}
            />
            <span>{row.confidence}%</span>
          </div>
        )
      }
    }
  },
  {
    field: 'enabled',
    label: '启用',
    search: { hidden: true },
    table: {
      width: 84,
      fixed: 'right',
      slots: {
        default: ({ row }: { row: AiAppItem }) => (
          <ElSwitch
            modelValue={row.status === '运行中'}
            inline-prompt
            active-text="ON"
            inactive-text="OFF"
            loading={togglingId.value === row.id}
            onChange={(value: boolean) => onToggle(row, value)}
          />
        )
      }
    }
  },
  {
    field: 'action',
    label: '操作',
    search: { hidden: true },
    table: {
      width: 180,
      fixed: 'right',
      slots: {
        default: ({ row }: { row: AiAppItem }) => (
          <>
            <BaseButton type="success" onClick={() => openDetail(row)}>
              {UI.detail}
            </BaseButton>
            <span
              class="ml-8px"
              title={
                row.status !== '运行中'
                  ? '应用已停用，请先在智能应用目录启用'
                  : modelStages.value[row.modelId] !== '已发布'
                    ? `关联模型为「${modelStages.value[row.modelId] || '未登记'}」，仅已发布版本可被调用`
                    : ''
              }
            >
              <BaseButton
                type="primary"
                disabled={row.status !== '运行中' || modelStages.value[row.modelId] !== '已发布'}
                onClick={() => openRun(row)}
              >
                {UI.run}
              </BaseButton>
            </span>
          </>
        )
      }
    }
  }
])

const { allSchemas } = useCrudSchemas(crudSchemas)

/** keep-alive 缓存页跨页返回时刷新列表与模型阶段，保证「可调用」判定与维护动作同步 */
const wasDeactivated = ref(false)
onMounted(loadOverview)
onDeactivated(() => {
  wasDeactivated.value = true
})
onActivated(() => {
  if (!wasDeactivated.value) return
  loadOverview()
  getList()
})
</script>

<template>
  <ContentWrap>
    <div class="ai-overview">
      <div class="ai-overview__item">
        <span class="ai-overview__label">智能应用</span>
        <strong>{{ overview?.appCount ?? '—' }}</strong>
        <span class="ai-overview__sub">运行中 {{ overview?.runningAppCount ?? '—' }}</span>
      </div>
      <div class="ai-overview__item">
        <span class="ai-overview__label">算法模型</span>
        <strong>{{ overview?.modelCount ?? '—' }}</strong>
        <span class="ai-overview__sub">已发布 {{ overview?.publishedModelCount ?? '—' }}</span>
      </div>
      <div class="ai-overview__item">
        <span class="ai-overview__label">今日研判</span>
        <strong>{{ overview?.todayInferenceCount ?? '—' }}</strong>
        <span class="ai-overview__sub">次模型推理</span>
      </div>
      <div class="ai-overview__item">
        <span class="ai-overview__label">平均置信度</span>
        <strong>{{ overview?.avgConfidence ?? '—' }}%</strong>
        <span class="ai-overview__sub">近期研判均值</span>
      </div>
      <div class="ai-overview__item">
        <span class="ai-overview__label">待人工复核</span>
        <strong>{{ overview?.pendingReviewCount ?? '—' }}</strong>
        <span class="ai-overview__sub">
          采纳率 {{ overview?.adoptionRate ?? '—' }}%（{{ overview?.reviewedCount ?? '—' }}
          条已复核）
        </span>
      </div>
    </div>

    <Search :schema="allSchemas.searchSchema" @search="setSearchParams" @reset="setSearchParams" />
    <div class="mb-10px">
      <BaseButton type="primary" @click="openRun()">{{ UI.runInference }}</BaseButton>
      <BaseButton class="ml-8px" @click="refresh">{{ UI.refresh }}</BaseButton>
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
    <AiAppDetailDialog v-model="detailVisible" :app="detailApp" />
    <AiInferenceRunDialog
      v-if="runVisible"
      v-model="runVisible"
      :source="runSource"
      :app-id="runAppId"
      @success="refresh"
    />
  </ContentWrap>
</template>

<style scoped lang="less">
.ai-overview {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;

  &__item {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 12px 16px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
    background: var(--el-bg-color);
  }

  &__label {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__sub {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  strong {
    color: var(--el-text-color-primary);
    font-size: 20px;
    font-weight: 500;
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
