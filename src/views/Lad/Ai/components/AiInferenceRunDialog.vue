<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  ElAlert,
  ElButton,
  ElDescriptions,
  ElDescriptionsItem,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElProgress,
  ElSelect,
  ElStep,
  ElSteps,
  ElTag
} from 'element-plus'
import { getAiAppListApi, runAiInferenceApi } from '@/api/lad/ai'
import type { AiAppItem, AiRunResult } from '@/api/lad/ai'
import { AI_RUN_STEP_TITLES } from '../aiConstants'

const props = defineProps<{
  modelValue: boolean
  defaultAppId?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'success'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const apps = ref<AiAppItem[]>([])
const running = ref(false)
const activeStep = ref(0)
const result = ref<AiRunResult | null>(null)
const stepHint = ref('')
const form = reactive({
  appId: '',
  targetId: 'UAV-20261223-0031',
  eventId: 'EVT-20261223-0031',
  scenario: ''
})

const STEP_HINTS = [
  '汇聚雷达 / 无线侦测 / 光电 / ADS-B 观测，按来源标注对齐时间语义…',
  '提取航迹、外形、区域与名单特征，标记缺失属性并降级…',
  '加载模型权重并执行推理，融合多维特征…',
  '生成结论、置信度与证据链，写入研判记录…'
]

async function loadApps() {
  const res = await getAiAppListApi({ pageIndex: 1, pageSize: 100, status: '运行中' })
  apps.value = res.data.list
  if (!form.appId) {
    form.appId =
      props.defaultAppId && apps.value.some((item) => item.id === props.defaultAppId)
        ? props.defaultAppId
        : apps.value[0]?.id || ''
  }
}

const delay = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))

async function start() {
  if (!form.appId) {
    ElMessage.warning('请选择智能应用')
    return
  }
  running.value = true
  result.value = null
  activeStep.value = 0
  for (let index = 0; index < AI_RUN_STEP_TITLES.length; index += 1) {
    stepHint.value = STEP_HINTS[index]
    activeStep.value = index
    await delay(420)
  }
  const res = await runAiInferenceApi({
    appId: form.appId,
    targetId: form.targetId,
    eventId: form.eventId,
    scenario: form.scenario
  })
  result.value = res.data || null
  activeStep.value = AI_RUN_STEP_TITLES.length
  running.value = false
  if (result.value) {
    ElMessage.success('智能研判完成，结论已写入研判记录')
    emit('success')
  }
}

function reset() {
  running.value = false
  activeStep.value = 0
  result.value = null
  stepHint.value = ''
}

onMounted(loadApps)
</script>

<template>
  <ElDialog
    v-model="visible"
    title="智能研判 · 运行"
    width="820px"
    :close-on-click-modal="false"
    @closed="reset"
  >
    <ElForm label-width="96px" class="ai-run-form">
      <ElFormItem label="智能应用">
        <ElSelect v-model="form.appId" filterable placeholder="请选择智能应用" :disabled="running">
          <ElOption v-for="app in apps" :key="app.id" :label="app.appName" :value="app.id" />
        </ElSelect>
        <span class="ai-run-form__hint"
          >调用 {{ apps.find((a) => a.id === form.appId)?.modelName || '—' }}</span
        >
      </ElFormItem>
      <ElFormItem label="目标ID">
        <ElInput v-model="form.targetId" clearable :disabled="running" />
      </ElFormItem>
      <ElFormItem label="事件ID">
        <ElInput v-model="form.eventId" clearable :disabled="running" />
      </ElFormItem>
      <ElFormItem label="研判场景">
        <ElInput
          v-model="form.scenario"
          type="textarea"
          :rows="2"
          placeholder="可选，留空则使用应用默认输入契约"
          :disabled="running"
        />
      </ElFormItem>
    </ElForm>

    <ElSteps :active="activeStep" finish-status="success" align-center class="ai-run-steps">
      <ElStep v-for="title in AI_RUN_STEP_TITLES" :key="title" :title="title" />
    </ElSteps>

    <div v-if="running" class="ai-run-progress">
      <ElProgress
        :percentage="Math.min(100, Math.round(((activeStep + 1) / 4) * 100))"
        :stroke-width="8"
      />
      <p>{{ stepHint }}</p>
    </div>

    <template v-if="result">
      <ElAlert type="success" :closable="false" show-icon title="研判完成" class="ai-run-result">
        <p class="ai-run-result__conclusion">{{ result.conclusion }}</p>
      </ElAlert>

      <ElDescriptions :column="2" border size="small" class="ai-run-result__desc">
        <ElDescriptionsItem label="调用应用">{{ result.appName }}</ElDescriptionsItem>
        <ElDescriptionsItem label="推理模型">{{ result.modelName }}</ElDescriptionsItem>
        <ElDescriptionsItem label="目标ID">{{ result.targetId }}</ElDescriptionsItem>
        <ElDescriptionsItem label="推理耗时">{{ result.latencyMs }} ms</ElDescriptionsItem>
        <ElDescriptionsItem label="研判记录">{{ result.inferenceId }}</ElDescriptionsItem>
        <ElDescriptionsItem label="人工复核"
          ><ElTag type="warning" effect="light">待复核</ElTag></ElDescriptionsItem
        >
      </ElDescriptions>

      <div class="ai-run-confidence">
        <span>结论置信度</span>
        <ElProgress :percentage="result.confidence" :stroke-width="10" />
        <strong>{{ result.confidence }}%</strong>
      </div>

      <div class="ai-run-evidence">
        <div class="ai-run-evidence__title">证据链</div>
        <div v-for="item in result.evidence" :key="item.label" class="ai-run-evidence__row">
          <span class="ai-run-evidence__label">{{ item.label }}</span>
          <span class="ai-run-evidence__value">{{ item.value }}</span>
          <span class="ai-run-evidence__source">{{ item.source }}</span>
        </div>
      </div>
    </template>

    <template #footer>
      <ElButton @click="visible = false">关闭</ElButton>
      <ElButton type="primary" :loading="running" @click="start">
        {{ result ? '重新研判' : '开始研判' }}
      </ElButton>
    </template>
  </ElDialog>
</template>

<style scoped lang="less">
.ai-run-form {
  &__hint {
    margin-left: 12px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}

.ai-run-steps {
  margin: 10px 0 18px;
}

.ai-run-progress {
  p {
    margin: 8px 0 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}

.ai-run-result {
  margin-top: 6px;

  &__conclusion {
    margin: 0;
    font-size: 13px;
    line-height: 1.6;
  }

  &__desc {
    margin-top: 14px;
  }
}

.ai-run-confidence {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
  font-size: 13px;
  color: var(--el-text-color-regular);

  :deep(.el-progress) {
    flex: 1;
  }
}

.ai-run-evidence {
  margin-top: 16px;

  &__title {
    margin-bottom: 8px;
    font-size: 13px;
    font-weight: 500;
  }

  &__row {
    display: flex;
    gap: 12px;
    padding: 6px 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
    font-size: 12px;
  }

  &__label {
    width: 100px;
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
</style>
