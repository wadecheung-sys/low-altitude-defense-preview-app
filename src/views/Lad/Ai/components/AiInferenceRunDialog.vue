<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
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
import {
  AI_CUSTOM_SCENARIO_ID,
  aiScenarioOptions,
  getAiAppListApi,
  getAiModelStageMapApi,
  getAiScenarioPreset,
  runAiInferenceApi
} from '@/api/lad/ai'
import type { AiAppItem, AiModelStage, AiRunResult } from '@/api/lad/ai'
import { AI_RUN_STEP_TITLES } from '../aiConstants'
import AiEvidenceChain from './AiEvidenceChain.vue'

type RunSource = 'toolbar' | 'app' | 'incident'

/**
 * 试运行弹窗按入口收敛参数：
 * toolbar  = 自由试运行，应用可选；
 * app      = 由目录行内「试运行」进入，应用锁定；
 * incident = 由事件详情进入，应用与当前事件目标/事件 ID 均锁定。
 */
const props = defineProps<{
  modelValue: boolean
  source?: RunSource
  appId?: string
  targetId?: string
  eventId?: string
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
const modelStages = ref<Record<string, AiModelStage>>({})
const running = ref(false)
const activeStep = ref(0)
const result = ref<AiRunResult | null>(null)
const stepHint = ref('')
const scenarioOptions = ref<{ label: string; value: string }[]>([])

/** 默认目标 / 事件 ID 按当天日期生成，避免跨天演示时弹窗带出旧日期的 ID */
const pad2 = (n: number) => String(n).padStart(2, '0')
function defaultIds() {
  const d = new Date()
  const day = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`
  return { targetId: `UAV-${day}-0031`, eventId: `EVT-${day}-0031` }
}

const form = reactive({
  appId: '',
  targetId: defaultIds().targetId,
  eventId: defaultIds().eventId,
  scenarioId: '',
  scenario: ''
})

const lockedApp = computed(() => props.source !== 'toolbar' && !!props.appId)
const lockContext = computed(() => props.source === 'incident')
const currentApp = computed(() => apps.value.find((item) => item.id === form.appId))
/** 自由试运行只允许选择运行中的应用；锁定入口若指向已停用应用则明确提示，不静默换应用 */
/** 自由试运行下拉只列「应用中 + 模型已发布」的可调用能力，避免选中后才报错 */
const runnableApps = computed(() =>
  apps.value.filter(
    (item) => item.status === '运行中' && modelStages.value[item.modelId] === '已发布'
  )
)
const appDisabled = computed(() => !!currentApp.value && currentApp.value.status !== '运行中')
/** 模型资产只有「已发布」阶段可被加载；应用运行中不等于模型可调用 */
const modelStage = computed(() =>
  currentApp.value ? modelStages.value[currentApp.value.modelId] : undefined
)
const modelBlocked = computed(() => !!currentApp.value && modelStage.value !== '已发布')
const runBlocked = computed(() => appDisabled.value || modelBlocked.value)
const blockedReason = computed(() => {
  if (appDisabled.value) return '该应用已停用，需先在智能应用目录启用后才能试运行'
  if (modelBlocked.value)
    return `关联模型「${currentApp.value?.modelName} ${currentApp.value?.version}」当前为「${modelStage.value || '未登记'}」，只有已发布版本可被调用，请到算法模型资产维护`
  return ''
})
const customScenario = computed(() => form.scenarioId === AI_CUSTOM_SCENARIO_ID)
const selectedScenarioSummary = computed(
  () => getAiScenarioPreset(form.appId, form.scenarioId)?.inputSummary || '按应用默认输入契约'
)

const dialogTitle = computed(() =>
  lockedApp.value && currentApp.value
    ? `智能研判试运行 · ${currentApp.value.appName}`
    : '智能研判 · 试运行'
)

const sourceHint = computed(() => {
  if (props.source === 'incident')
    return '目标与事件沿用当前事件，应用固定为威胁等级智能评估；仅需选择研判场景。'
  if (props.source === 'app')
    return '应用由列表指定，本次试运行不可切换；请指定目标、事件与研判场景。'
  return '自由试运行：可从当前可调用的能力中选择应用（应用需启用且模型已发布），并指定目标、事件与研判场景。'
})

const STEP_HINTS = [
  '汇聚雷达 / 无线侦测 / 光电 / ADS-B 观测，按来源标注对齐时间语义…',
  '提取航迹、外形、区域与名单特征，标记缺失属性并降级…',
  '加载模型权重并执行推理，融合多维特征…',
  '生成结论、置信度与证据链，写入研判记录…'
]

function resetScenario() {
  scenarioOptions.value = aiScenarioOptions(form.appId)
  form.scenarioId = scenarioOptions.value[0]?.value || AI_CUSTOM_SCENARIO_ID
  form.scenario = ''
}

async function loadContexts() {
  const [appRes, stageRes] = await Promise.all([
    getAiAppListApi({ pageIndex: 1, pageSize: 100 }),
    getAiModelStageMapApi()
  ])
  apps.value = appRes.data.list
  modelStages.value = stageRes.data
  form.appId = props.appId || runnableApps.value[0]?.id || ''
  form.targetId = props.targetId?.trim() || defaultIds().targetId
  form.eventId = props.eventId?.trim() || defaultIds().eventId
  resetScenario()
}

watch(
  () => form.appId,
  () => {
    if (!running.value) resetScenario()
  }
)

/** 弹窗每次打开都重新读取应用与模型阶段，避免维护动作后状态不同步 */
watch(
  () => props.modelValue,
  (open) => {
    if (open) loadContexts()
  },
  { immediate: true }
)

const delay = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))

async function start() {
  if (!form.appId) {
    ElMessage.warning('请选择智能应用')
    return
  }
  if (runBlocked.value) {
    ElMessage.warning(blockedReason.value || '当前能力不可试运行')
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
    scenarioId: customScenario.value ? undefined : form.scenarioId,
    scenario: customScenario.value ? form.scenario : undefined
  })
  result.value = res.data || null
  activeStep.value = AI_RUN_STEP_TITLES.length
  running.value = false
  if (result.value) {
    ElMessage.success(
      result.value.duplicated
        ? '试运行完成（重复研判）：结论已写入研判记录，建议先完成人工复核'
        : '试运行完成，结论已写入研判记录'
    )
    emit('success')
  } else {
    ElMessage.warning(
      modelBlocked.value
        ? `试运行未执行：关联模型当前为「${modelStage.value || '未登记'}」，仅已发布版本可调用`
        : '试运行未执行：应用已停用，请先在智能应用目录启用'
    )
  }
}

function reset() {
  running.value = false
  activeStep.value = 0
  result.value = null
  stepHint.value = ''
}
</script>

<template>
  <ElDialog
    v-model="visible"
    :title="dialogTitle"
    width="820px"
    :close-on-click-modal="false"
    @closed="reset"
  >
    <ElAlert type="info" :closable="false" show-icon :title="sourceHint" class="ai-run-hint" />
    <ElAlert
      v-if="runBlocked"
      type="warning"
      :closable="false"
      show-icon
      :title="blockedReason"
      class="ai-run-hint"
    />

    <ElForm label-width="96px" class="ai-run-form">
      <ElFormItem label="智能应用">
        <div v-if="lockedApp" class="ai-run-form__locked">
          <ElTag type="primary" effect="light">{{ currentApp?.appName }}</ElTag>
          <span>调用 {{ currentApp?.modelName || '—' }} {{ currentApp?.version || '' }}</span>
          <ElTag
            v-if="modelStage"
            :type="modelStage === '已发布' ? 'success' : 'warning'"
            effect="light"
            size="small"
          >
            {{ modelStage }}
          </ElTag>
        </div>
        <template v-else>
          <ElSelect
            v-model="form.appId"
            filterable
            placeholder="请选择智能应用"
            :disabled="running"
          >
            <ElOption
              v-for="app in runnableApps"
              :key="app.id"
              :label="app.appName"
              :value="app.id"
            />
          </ElSelect>
          <span class="ai-run-form__hint">
            调用 {{ currentApp?.modelName || '—' }} · 模型阶段 {{ modelStage || '未登记' }}
          </span>
        </template>
      </ElFormItem>
      <ElFormItem label="目标ID">
        <ElInput v-model="form.targetId" clearable :disabled="running || lockContext" />
        <span v-if="lockContext" class="ai-run-form__hint">沿用当前事件</span>
      </ElFormItem>
      <ElFormItem label="事件ID">
        <ElInput v-model="form.eventId" clearable :disabled="running || lockContext" />
        <span v-if="lockContext" class="ai-run-form__hint">沿用当前事件</span>
      </ElFormItem>
      <ElFormItem label="研判场景">
        <ElSelect
          v-model="form.scenarioId"
          placeholder="选择输入上下文"
          :disabled="running"
          style="width: 100%"
        >
          <ElOption
            v-for="opt in scenarioOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem v-if="customScenario" label="场景描述">
        <ElInput
          v-model="form.scenario"
          type="textarea"
          :rows="2"
          placeholder="填写本次推理的输入上下文，如观测源、区域类型、气象、设备状态"
          :disabled="running"
        />
      </ElFormItem>
      <ElFormItem v-else label="输入摘要">
        <span class="ai-run-form__hint">{{ selectedScenarioSummary }}</span>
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
      <ElAlert
        :type="result.duplicated ? 'warning' : 'success'"
        :closable="false"
        show-icon
        :title="result.duplicated ? '研判完成 · 重复研判' : '研判完成'"
        class="ai-run-result"
      >
        <p class="ai-run-result__conclusion">{{ result.conclusion }}</p>
        <p v-if="result.duplicated" class="ai-run-result__duplicated">
          同目标同应用已存在待复核记录，本次为重复研判；建议先完成人工复核，避免堆积重复结论。
        </p>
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
        <ElProgress :percentage="result.confidence" :stroke-width="10" :show-text="false" />
        <strong>{{ result.confidence }}%</strong>
      </div>

      <AiEvidenceChain :items="result.evidence" title="证据链追溯" />
    </template>

    <template #footer>
      <ElButton @click="visible = false">关闭</ElButton>
      <ElButton type="primary" :loading="running" :disabled="runBlocked" @click="start">
        {{ result ? '重新试运行' : '开始试运行' }}
      </ElButton>
    </template>
  </ElDialog>
</template>

<style scoped lang="less">
.ai-run-hint {
  margin-bottom: 16px;
}

.ai-run-form {
  &__hint {
    margin-left: 12px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__locked {
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--el-text-color-regular);
    font-size: 13px;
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

  &__duplicated {
    margin: 8px 0 0;
    font-size: 12px;
    line-height: 1.5;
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
