<script setup lang="tsx">
import { onMounted, reactive, ref, unref } from 'vue'
import {
  ElDescriptions,
  ElDescriptionsItem,
  ElDialog,
  ElDrawer,
  ElTag,
  ElProgress
} from 'element-plus'
import { ContentWrap } from '@/components/ContentWrap'
import { Search } from '@/components/Search'
import { Table } from '@/components/Table'
import { BaseButton } from '@/components/Button'
import { useTable } from '@/hooks/web/useTable'
import { CrudSchema, useCrudSchemas } from '@/hooks/web/useCrudSchemas'
import { getAiModelListApi } from '@/api/lad/ai'
import type { AiModelItem } from '@/api/lad/ai'
import { AI_SEARCH_COL, UI, aiStatusOptions } from './aiConstants'
import { allOption } from '../shared/ladOptionConstants'

defineOptions({ name: 'LadAiModelList' })

const searchParams = ref<Recordable>({})
const drawerVisible = ref(false)
const activeModel = ref<AiModelItem | null>(null)
const checkVisible = ref(false)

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
      width: 100,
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
    field: 'modelCode',
    label: '模型编码',
    search: { hidden: true },
    table: { width: 150, showOverflowTooltip: true }
  },
  {
    field: 'modelName',
    label: '模型名称',
    search: { hidden: true },
    table: { minWidth: 190, showOverflowTooltip: true }
  },
  {
    field: 'modelType',
    label: '模型类型',
    search: { hidden: true },
    table: { width: 120 }
  },
  {
    field: 'version',
    label: '版本',
    search: { hidden: true },
    table: { width: 100 }
  },
  {
    field: 'accuracy',
    label: '准确率',
    search: { hidden: true },
    table: {
      width: 150,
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
    table: { width: 100, slots: { default: ({ row }: { row: AiModelItem }) => `${row.recall}%` } }
  },
  {
    field: 'latencyMs',
    label: '推理耗时',
    search: { hidden: true },
    table: {
      width: 110,
      slots: { default: ({ row }: { row: AiModelItem }) => `${row.latencyMs} ms` }
    }
  },
  {
    field: 'relatedAppIds',
    label: '关联应用',
    search: { hidden: true },
    table: {
      width: 100,
      align: 'center',
      slots: { default: ({ row }: { row: AiModelItem }) => `${row.relatedAppIds.length} 个` }
    }
  },
  {
    field: 'updatedAt',
    label: '更新时间',
    search: { hidden: true },
    table: { width: 170 }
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

onMounted(getList)
</script>

<template>
  <ContentWrap>
    <Search :schema="allSchemas.searchSchema" @search="setSearchParams" @reset="setSearchParams" />
    <div class="mb-10px">
      <BaseButton type="primary" @click="checkVisible = true">{{ UI.modelCheck }}</BaseButton>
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
        </ElDescriptions>
      </template>
    </ElDrawer>

    <ElDialog v-model="checkVisible" title="模型校验" width="520px">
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
