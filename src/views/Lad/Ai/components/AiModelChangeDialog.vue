<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ElAlert,
  ElButton,
  ElDialog,
  ElInput,
  ElMessage,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElSelect,
  ElTag
} from 'element-plus'
import { changeAiModelApi } from '@/api/lad/ai'
import type { AiModelItem, AiPlaybookItem } from '@/api/lad/ai'
import type { AiModelChangeInput } from '@/api/lad/ai/types'
import { modelStageTagType } from '../aiConstants'

type ChangeAction = AiModelChangeInput['action']

const props = defineProps<{
  modelValue: boolean
  model: AiModelItem | null
  playbooks: AiPlaybookItem[]
  initialAction?: ChangeAction
  presetReason?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'success'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const ACTIONS: { value: ChangeAction; label: string; hint: string }[] = [
  { value: '发布新版本', label: '发布新版本', hint: '登记迭代版本并同步已绑定应用的版本快照' },
  { value: '发布候选版本', label: '发布候选版本', hint: '候选版本通过评测基准校验后进入已发布' },
  { value: '回退版本', label: '回退版本', hint: '把已下线版本重新发布，恢复可被调用状态' },
  { value: '设为待验证', label: '设为待验证', hint: '退回评测阶段，暂不供智能应用调用' },
  { value: '下线模型', label: '下线模型', hint: '退役当前版本，绑定应用需到应用目录另行确认' }
]

const STAGE_ACTIONS: Record<string, ChangeAction[]> = {
  待验证: ['发布候选版本', '下线模型'],
  已发布: ['发布新版本', '设为待验证', '下线模型'],
  已下线: ['回退版本', '设为待验证']
}

const action = ref<ChangeAction>('发布新版本')
const version = ref('')
const operator = ref('算法管理员')
const reason = ref('')
const datasetRef = ref('')
const submitting = ref(false)

const allowedActions = computed(() => {
  const allowed = STAGE_ACTIONS[props.model?.status || ''] ?? []
  return ACTIONS.filter((item) => allowed.includes(item.value))
})

const isRelease = computed(
  () =>
    action.value === '发布新版本' || action.value === '发布候选版本' || action.value === '回退版本'
)

const currentAction = computed(() => ACTIONS.find((item) => item.value === action.value))

function suggestVersion(current: string): string {
  const match = current.match(/^V(\d+)\.(\d+)\.(\d+)$/)
  return match ? `V${match[1]}.${Number(match[2]) + 1}.0` : `${current}.1`
}

const suggestedVersion = computed(() => suggestVersion(props.model?.version || 'V1.0.0'))

const impactText = computed(() => {
  const count = props.model?.relatedAppIds.length ?? 0
  if (isRelease.value && version.value.trim() && version.value.trim() !== props.model?.version) {
    return `将同步 ${count} 个已绑定智能应用的版本快照，避免应用侧展示版本滞后。`
  }
  if (count)
    return `当前有 ${count} 个智能应用绑定此模型，状态变化会影响其可调用性，请到应用目录确认。`
  return '此模型尚未绑定智能应用，变更只影响资产台账本身。'
})

watch(
  () => props.modelValue,
  (opened) => {
    if (!opened) return
    const allowed = STAGE_ACTIONS[props.model?.status || ''] ?? []
    action.value =
      props.initialAction && allowed.includes(props.initialAction)
        ? props.initialAction
        : allowed[0] || '发布新版本'
    version.value = action.value === '发布新版本' ? suggestedVersion.value : ''
    operator.value = '算法管理员'
    reason.value = props.presetReason || ''
    datasetRef.value = props.model?.evalDatasetRef || ''
  },
  // 父组件同帧设置 model 与 visible，组件挂载时 modelValue 已为 true，必须 immediate 才能应用 initialAction / presetReason
  { immediate: true }
)

watch(action, (value) => {
  version.value = value === '发布新版本' ? suggestedVersion.value : ''
})

async function submit() {
  if (!props.model) return
  if (!reason.value.trim()) {
    ElMessage.warning('请填写变更原因，用于版本追溯')
    return
  }
  submitting.value = true
  try {
    const res = await changeAiModelApi({
      id: props.model.id,
      action: action.value,
      version: isRelease.value ? version.value.trim() || undefined : undefined,
      operator: operator.value,
      reason: reason.value,
      datasetRef: datasetRef.value || undefined
    })
    if (!res.data) {
      ElMessage.error('模型资产不存在，维护未生效')
      return
    }
    ElMessage.success(
      `${currentAction.value?.label || '变更'}完成：${res.data.toVersion} · ${res.data.toStage}`
    )
    emit('success')
    visible.value = false
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <ElDialog v-model="visible" title="模型资产维护" width="620px">
    <template v-if="model">
      <div class="ai-mc-head">
        <ElTag type="primary" effect="light">{{ model.modelCode }}</ElTag>
        <strong>{{ model.modelName }}</strong>
        <ElTag :type="modelStageTagType(model.status)" effect="dark" round size="small">
          {{ model.status }}
        </ElTag>
        <span class="ai-mc-head__version">{{ model.version }}</span>
      </div>

      <div class="ai-mc-meta">
        <span>负责人：{{ model.owner || '未指定' }}</span>
        <span>评测基准：{{ model.evalDatasetRef || '尚未绑定测试数据集' }}</span>
        <span>关联应用：{{ model.relatedAppIds.length }} 个</span>
      </div>

      <div class="ai-mc-field">
        <label>维护动作</label>
        <ElRadioGroup v-model="action" class="ai-mc-actions">
          <ElRadio v-for="item in allowedActions" :key="item.value" :value="item.value">
            {{ item.label }}
          </ElRadio>
        </ElRadioGroup>
        <p class="ai-mc-hint">{{ currentAction?.hint }}</p>
      </div>

      <div v-if="isRelease" class="ai-mc-field">
        <label>目标版本号</label>
        <ElInput
          v-model="version"
          clearable
          :placeholder="
            action === '回退版本'
              ? '填写回退目标版本，如 V2.2.0；留空恢复原版本号'
              : `建议 ${suggestedVersion}`
          "
        />
      </div>

      <div class="ai-mc-field">
        <label>评测依据（测试数据集）</label>
        <ElSelect
          v-model="datasetRef"
          clearable
          placeholder="选择本次发布所依据的评测集"
          style="width: 100%"
        >
          <ElOption
            v-for="pb in playbooks"
            :key="pb.code"
            :label="`${pb.code} · ${pb.name}`"
            :value="pb.code"
          />
        </ElSelect>
      </div>

      <div class="ai-mc-field">
        <label>操作人</label>
        <ElInput v-model="operator" clearable />
      </div>

      <div class="ai-mc-field">
        <label>变更原因</label>
        <ElInput
          v-model="reason"
          type="textarea"
          :rows="3"
          placeholder="例如：根据误报反馈补充样本后重新评测，指标达标予以发布"
        />
      </div>

      <ElAlert type="info" :closable="false" show-icon :title="impactText" class="ai-mc-impact" />
      <p class="ai-mc-hint">变更将写入模型变更记录，供后续追溯版本、责任人与评测依据。</p>
    </template>

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="submit">确认变更</ElButton>
    </template>
  </ElDialog>
</template>

<style scoped lang="less">
.ai-mc-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 14px;

  &__version {
    margin-left: auto;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}

.ai-mc-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-bottom: 16px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.ai-mc-field {
  margin-bottom: 14px;

  > label {
    display: block;
    margin-bottom: 6px;
    color: var(--el-text-color-regular);
    font-size: 13px;
  }
}

.ai-mc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
}

.ai-mc-impact {
  margin-top: 4px;
}

.ai-mc-hint {
  margin: 8px 0 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.6;
}
</style>
