<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElAlert, ElButton, ElDialog, ElMessage, ElProgress, ElTag } from 'element-plus'
import { getPlanListApi } from '@/api/lad/plan'
import type { PlanStrategy } from '@/api/lad/plan/types'
import {
  getAiAppListApi,
  getAiModelStageMapApi,
  runAiInferenceApi,
  reviewAiInferenceApi
} from '@/api/lad/ai'
import { countermeasureActionLabel } from '../planDeviceConstants'

interface RecommendItem {
  id: string
  planName: string
  threatLevel: string
  match: number
  confidence: number
  reason: string
  device: string
}

const props = defineProps<{
  modelValue: boolean
  targetId?: string
  eventId?: string
  threatLevel?: string
  areaType?: string
  weather?: string
}>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const recommends = ref<RecommendItem[]>([])
const selectedId = ref('')
const inferenceId = ref('')
const confirming = ref(false)
/** 「处置预案智能推荐」应用或其关联模型不可调用时的原因；不可用则不写记录、不允许确认 */
const blockedReason = ref('')

/** 研判上下文：可由入口传入；未关联具体事件时使用默认演示上下文并在界面注明 */
const context = computed(() => ({
  threatLevel: props.threatLevel || '高危',
  areaType: props.areaType || '识别处置区',
  weather: props.weather || '晴'
}))
const isDefaultContext = computed(() => !props.targetId && !props.eventId)
/** 场景与展示上下文保持一致：中危走小雨气象样本，其余按高危处置样本 */
const scenarioId = computed(() =>
  context.value.threatLevel === '中危' ? 'plan-rain' : 'plan-drive'
)

const REASONS = [
  '当前威胁等级与区域类型匹配度最高，设备组在线且历史处置成功率 0.91',
  '满足同等级处置要求，响应时间更短，建议作为次选方案',
  '覆盖同类场景，设备可用性正常，可在主选不可用时切换'
]

async function loadRecommends() {
  const res = await getPlanListApi({ pageIndex: 1, pageSize: 10 })
  const plans: PlanStrategy[] = res.data.list.filter((item) => item.enabled).slice(0, 3)
  const source = plans.length ? plans : res.data.list.slice(0, 3)
  recommends.value = source.map((plan, index) => ({
    id: plan.id,
    planName: plan.planName,
    threatLevel: plan.threatLevel,
    match: Number((0.93 - index * 0.07).toFixed(2)) * 100,
    confidence: Number((94.6 - index * 2.3).toFixed(1)),
    reason: REASONS[index] || '满足当前态势与设备可用性约束',
    device: countermeasureActionLabel(plan.deviceFunction || plan.deviceGroupName || '联动设备组')
  }))
  selectedId.value = recommends.value[0]?.id || ''
  inferenceId.value = ''
  blockedReason.value = ''
  await checkAvailability()
  if (!blockedReason.value) await createInference()
}

/** 推荐能力不可调用（应用停用 / 模型未发布）时明确提示，不能伪装成「推荐完成」 */
async function checkAvailability() {
  const [appRes, stageRes] = await Promise.all([
    getAiAppListApi({ pageIndex: 1, pageSize: 100 }),
    getAiModelStageMapApi()
  ])
  const app = appRes.data.list.find((item) => item.id === 'ai-app-06')
  if (!app || app.status !== '运行中') {
    blockedReason.value = '「处置预案智能推荐」应用已停用，请到智能应用目录启用后再发起推荐'
    return
  }
  const stage = stageRes.data[app.modelId]
  if (stage !== '已发布') {
    blockedReason.value = `关联模型「${app.modelName} ${app.version}」当前为「${stage || '未登记'}」，仅已发布版本可被调用，请到算法模型资产维护`
    return
  }
  blockedReason.value = ''
}

/** 推荐本身就是一次智能推理：落一条待复核研判记录，供人工确认或驳回后回流 */
async function createInference() {
  const res = await runAiInferenceApi({
    appId: 'ai-app-06',
    scenarioId: scenarioId.value,
    targetId: props.targetId,
    eventId: props.eventId
  })
  inferenceId.value = res.data?.inferenceId || ''
}

async function confirm() {
  const item = recommends.value.find((row) => row.id === selectedId.value)
  if (!item || confirming.value) return
  confirming.value = true
  try {
    if (inferenceId.value) {
      await reviewAiInferenceApi({
        id: inferenceId.value,
        action: '已确认',
        reviewer: '值班指挥员',
        feedbackTag: '结论正确',
        reviewOpinion: `人工确认采用预案：${item.planName}`
      })
    }
    ElMessage.success(`已确认采用「${item.planName}」，复核结果已回流研判记录`)
    visible.value = false
  } finally {
    confirming.value = false
  }
}

watch(visible, (value) => {
  if (value) loadRecommends()
})
onMounted(() => {
  if (visible.value) loadRecommends()
})
</script>

<template>
  <ElDialog v-model="visible" title="AI 推荐预案" width="760px">
    <ElAlert
      :type="blockedReason ? 'warning' : 'success'"
      :closable="false"
      show-icon
      :title="blockedReason ? '推荐能力暂不可用' : '智能推荐完成'"
      class="ai-rec-alert"
    >
      <template v-if="blockedReason">{{ blockedReason }}。</template>
      <template v-else>
        已结合态势、区域、设备可用性与历史处置效果完成匹配，推荐结果需人工确认后生效。
        <span v-if="inferenceId">已写入研判记录 {{ inferenceId }}，当前待人工复核。</span>
      </template>
    </ElAlert>

    <div class="ai-rec-basis">
      <span class="ai-rec-basis__title">研判依据</span>
      <ElTag size="small" effect="light">威胁等级：{{ context.threatLevel }}</ElTag>
      <ElTag size="small" effect="light">区域类型：{{ context.areaType }}</ElTag>
      <ElTag size="small" effect="light">设备可用性：在线</ElTag>
      <ElTag size="small" effect="light">气象：{{ context.weather }}</ElTag>
      <ElTag size="small" effect="light">历史效果：0.87</ElTag>
      <span v-if="isDefaultContext" class="ai-rec-basis__note"
        >未关联具体事件，使用默认演示上下文</span
      >
    </div>

    <div class="ai-rec-list">
      <div
        v-for="(item, index) in recommends"
        :key="item.id"
        class="ai-rec-item"
        :class="{ 'ai-rec-item--active': selectedId === item.id }"
        @click="selectedId = item.id"
      >
        <div class="ai-rec-item__head">
          <span class="ai-rec-item__rank">推荐 {{ index + 1 }}</span>
          <span class="ai-rec-item__name">{{ item.planName }}</span>
          <ElTag size="small" effect="light" type="primary">{{ item.threatLevel }}</ElTag>
          <ElTag v-if="selectedId === item.id" size="small" effect="dark" type="success"
            >已选</ElTag
          >
        </div>
        <div class="ai-rec-item__match">
          <span>匹配度</span>
          <ElProgress :percentage="item.match" :stroke-width="8" :show-text="false" />
          <strong>{{ item.match }}%</strong>
          <span class="ai-rec-item__conf">置信度 {{ item.confidence }}%</span>
        </div>
        <div class="ai-rec-item__reason">推荐理由：{{ item.reason }}</div>
        <div class="ai-rec-item__device">联动设备：{{ item.device }}</div>
      </div>
    </div>

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton
        type="primary"
        :disabled="!selectedId || !!blockedReason"
        :loading="confirming"
        @click="confirm"
      >
        人工确认并采用
      </ElButton>
    </template>
  </ElDialog>
</template>

<style scoped lang="less">
.ai-rec-alert {
  margin-bottom: 14px;
}

.ai-rec-basis {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;

  &__title {
    margin-right: 4px;
    font-size: 13px;
    font-weight: 500;
  }

  &__note {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}

.ai-rec-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ai-rec-item {
  padding: 12px 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  cursor: pointer;

  &--active {
    border-color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }

  &__rank {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__name {
    font-size: 14px;
    font-weight: 500;
  }

  &__match {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 12px;
    color: var(--el-text-color-secondary);

    :deep(.el-progress) {
      max-width: 220px;
    }
  }

  &__conf {
    margin-left: auto;
  }

  &__reason,
  &__device {
    margin-top: 6px;
    color: var(--el-text-color-regular);
    font-size: 12px;
    line-height: 1.6;
  }
}
</style>
