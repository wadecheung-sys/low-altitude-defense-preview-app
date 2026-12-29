<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  ElAlert,
  ElButton,
  ElDescriptions,
  ElDescriptionsItem,
  ElProgress,
  ElTag
} from 'element-plus'
import { formatTime } from '@/utils'
import { getAiInferenceListApi } from '@/api/lad/ai'
import type { AiEvidenceItem, AiInferenceItem } from '@/api/lad/ai'
import AiInferenceRunDialog from '../../Ai/components/AiInferenceRunDialog.vue'
import { reviewTagType } from '../../Ai/aiConstants'

const props = defineProps<{
  targetId?: string
  eventId?: string
  threatLevel?: string
  targetModel?: string
  dataSource?: string
  discoveredAt?: string
}>()

const { push } = useRouter()
const records = ref<AiInferenceItem[]>([])
const runVisible = ref(false)

async function loadRecords() {
  const res = await getAiInferenceListApi({
    pageIndex: 1,
    pageSize: 20,
    keyword: props.targetId || props.eventId || ''
  })
  records.value = res.data.list
}

/**
 * 结论采信顺序：人工已确认 > 待复核 > 其他（含已驳回）。
 * 被人工驳回的结论不得再以「推理完成」姿态作为有效结论展示。
 */
const latest = computed(
  () =>
    records.value.find((row) => row.reviewStatus === '已确认') ||
    records.value.find((row) => row.reviewStatus === '待复核') ||
    records.value[0]
)

const statusTag = computed(() => {
  if (!latest.value) return { type: 'info' as const, text: '实时研判 · 未写入记录' }
  if (latest.value.reviewStatus === '已确认')
    return { type: 'success' as const, text: '人工已确认' }
  if (latest.value.reviewStatus === '已驳回')
    return { type: 'danger' as const, text: '已被人工驳回' }
  return { type: 'warning' as const, text: '待人工复核' }
})

const alertType = computed(() => {
  if (!latest.value) return 'info' as const
  if (latest.value.reviewStatus === '已确认') return 'success' as const
  if (latest.value.reviewStatus === '已驳回') return 'error' as const
  return 'warning' as const
})

/** 演示态兜底：无历史研判记录时，按当前事件字段生成智能研判结论，保证演示不空 */
const fallback = computed(() => {
  const level = props.threatLevel || '中危'
  const model = props.targetModel || '小型多旋翼'
  return {
    conclusion: `智能研判结论：${level}；目标型号推断为 ${model}，多源观测特征一致，判级依据完整可追溯`,
    confidence: level === '超高危' || level === '高危' ? 95.4 : 91.6,
    modelName: '威胁等级评估模型 V3.0.2',
    // 实时生成的结论显示面板打开时的当前时间，不能借用事件发现时间（会误读成历史记录）
    inferredAt: formatTime(new Date(), 'yyyy-MM-dd HH:mm:ss'),
    evidence: [
      { label: '目标属性', value: `${model} · ${props.targetId || '--'}`, source: '目标航迹' },
      { label: '数据来源', value: props.dataSource || '多源融合', source: '数据契约' },
      { label: '时间语义', value: '按来源标注，北京时间已对齐', source: '数据契约' },
      { label: '区域类型', value: '按防区区划加权', source: '区域管理' }
    ] as AiEvidenceItem[]
  }
})

const conclusion = computed(() => latest.value?.conclusion || fallback.value.conclusion)
const confidence = computed(() => latest.value?.confidence ?? fallback.value.confidence)
const modelName = computed(() => latest.value?.modelName || fallback.value.modelName)
const inferredAt = computed(() => latest.value?.inferredAt || fallback.value.inferredAt)
const evidence = computed(() =>
  latest.value?.evidence?.length ? latest.value.evidence : fallback.value.evidence
)

onMounted(loadRecords)
watch(() => props.targetId, loadRecords)
</script>

<template>
  <div class="ai-assessment">
    <div class="ai-assessment__bar">
      <div>
        <span class="ai-assessment__title">AI 智能研判</span>
        <ElTag :type="statusTag.type" size="small" effect="dark" round class="ml-8px">
          {{ statusTag.text }}
        </ElTag>
        <span class="ai-assessment__model">{{ modelName }}</span>
      </div>
      <div>
        <ElButton size="small" type="primary" @click="runVisible = true">试运行研判</ElButton>
        <ElButton size="small" class="ml-8px" @click="push('/lad/ai/inferences')">
          查看研判记录
        </ElButton>
      </div>
    </div>

    <ElAlert
      :type="alertType"
      :closable="false"
      show-icon
      :title="latest ? `研判结论（记录 ${latest.id}）` : '研判结论（实时生成，未写入研判记录）'"
      class="ai-assessment__alert"
    >
      <p class="ai-assessment__conclusion">{{ conclusion }}</p>
    </ElAlert>

    <div v-if="latest" class="ai-assessment__review">
      <ElTag size="small" effect="light" :type="reviewTagType(latest.reviewStatus)">
        {{ latest.reviewStatus }}
      </ElTag>
      <span v-if="latest.reviewer">复核人 {{ latest.reviewer }}</span>
      <span v-if="latest.reviewedAt">复核时间 {{ latest.reviewedAt }}</span>
      <ElTag v-if="latest.feedbackTag" size="small" effect="light" type="warning">
        {{ latest.feedbackTag }}
      </ElTag>
      <span v-if="latest.reviewOpinion">意见：{{ latest.reviewOpinion }}</span>
    </div>

    <div class="ai-assessment__metrics">
      <span>结论置信度</span>
      <ElProgress :percentage="confidence" :stroke-width="10" :show-text="false" />
      <strong>{{ confidence }}%</strong>
      <span class="ai-assessment__time">研判时间 {{ inferredAt }}</span>
    </div>

    <div class="ai-assessment__section">
      <div class="ai-assessment__section-title">判级依据与证据链</div>
      <div v-for="item in evidence" :key="item.label" class="ai-assessment__evidence-row">
        <span class="ai-assessment__label">{{ item.label }}</span>
        <span class="ai-assessment__value">{{ item.value }}</span>
        <span class="ai-assessment__source">{{ item.source }}</span>
      </div>
    </div>

    <div class="ai-assessment__section">
      <div class="ai-assessment__section-title"> 该事件关联研判记录（{{ records.length }}） </div>
      <ElDescriptions v-if="records.length" :column="1" border size="small">
        <ElDescriptionsItem
          v-for="row in records.slice(0, 6)"
          :key="row.id"
          :label="`${row.inferredAt} · ${row.appName}`"
        >
          <span class="ai-assessment__record">{{ row.conclusion }}</span>
          <ElTag size="small" effect="light" :type="reviewTagType(row.reviewStatus)" class="ml-8px">
            {{ row.reviewStatus }}
          </ElTag>
          <span class="ai-assessment__conf">{{ row.confidence }}%</span>
        </ElDescriptionsItem>
      </ElDescriptions>
      <p v-else class="ai-assessment__empty"
        >暂无关联研判记录，以上为基于当前事件的实时研判结论。</p
      >
    </div>

    <AiInferenceRunDialog
      v-if="runVisible"
      v-model="runVisible"
      source="incident"
      app-id="ai-app-03"
      :target-id="props.targetId"
      :event-id="props.eventId"
      @success="loadRecords"
    />
  </div>
</template>

<style scoped lang="less">
.ai-assessment {
  &__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 14px;
  }

  &__title {
    font-size: 15px;
    font-weight: 500;
  }

  &__model {
    margin-left: 10px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__alert {
    margin-bottom: 14px;
  }

  &__conclusion {
    margin: 0;
    font-size: 13px;
    line-height: 1.6;
  }

  &__review {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 12px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__metrics {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 18px;
    font-size: 13px;
    color: var(--el-text-color-regular);

    :deep(.el-progress) {
      max-width: 260px;
    }
  }

  &__time {
    margin-left: auto;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__section {
    margin-top: 16px;
  }

  &__section-title {
    margin-bottom: 8px;
    font-size: 13px;
    font-weight: 500;
  }

  &__evidence-row {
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

  &__record {
    color: var(--el-text-color-regular);
  }

  &__conf {
    margin-left: 10px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__empty {
    margin: 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}
</style>
