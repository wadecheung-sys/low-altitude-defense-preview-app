<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ElButton,
  ElDialog,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElOption,
  ElSelect
} from 'element-plus'
import { saveAiModelApi } from '@/api/lad/ai'
import type { AiModelItem, AiModelSaveInput, AiPlaybookItem } from '@/api/lad/ai'
import { AI_MODEL_ACCESS_MODES } from '@/api/lad/ai/types'

const props = defineProps<{
  modelValue: boolean
  /** 传入表示编辑既有资产；null 表示新增 */
  model: AiModelItem | null
  playbooks: AiPlaybookItem[]
  /** 已有模型类型 + 预留类型，支持下拉新建 */
  modelTypes: string[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'success'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const isEdit = computed(() => !!props.model)
const title = computed(() => (isEdit.value ? `编辑模型 · ${props.model?.modelName}` : '新增模型'))

interface EditForm {
  modelName: string
  modelType: string
  version: string
  provider: string
  accessMode: string
  accessUrl: string
  apiKey: string
  maxTokens?: number
  owner: string
  inputContract: string
  outputContract: string
  accuracy?: number
  recall?: number
  latencyMs?: number
  evalDatasetRef: string
  description: string
  operator: string
  reason: string
}

const blankForm = (): EditForm => ({
  modelName: '',
  modelType: '对话模型',
  version: 'V1.0.0',
  provider: '',
  accessMode: 'OpenAPI',
  accessUrl: '',
  apiKey: '',
  maxTokens: undefined,
  owner: '',
  inputContract: '',
  outputContract: '',
  accuracy: undefined,
  recall: undefined,
  latencyMs: undefined,
  evalDatasetRef: '',
  description: '',
  operator: '算法管理员',
  reason: ''
})

const form = ref<EditForm>(blankForm())
const submitting = ref(false)

watch(
  () => props.modelValue,
  (opened) => {
    if (!opened) return
    if (props.model) {
      const m = props.model
      form.value = {
        modelName: m.modelName,
        modelType: m.modelType,
        version: m.version,
        provider: m.provider || '',
        accessMode: m.accessMode || 'OpenAPI',
        accessUrl: m.accessUrl || '',
        apiKey: '',
        maxTokens: m.maxTokens,
        owner: m.owner || '',
        inputContract: m.inputContract,
        outputContract: m.outputContract,
        accuracy: m.accuracy,
        recall: m.recall,
        latencyMs: m.latencyMs,
        evalDatasetRef: m.evalDatasetRef || '',
        description: m.description,
        operator: '算法管理员',
        reason: ''
      }
    } else {
      form.value = blankForm()
    }
  },
  // 父组件同帧设置 model 与 visible，组件挂载时 modelValue 已为 true，必须 immediate 才能初始化表单
  { immediate: true }
)

async function submit() {
  if (!form.value.modelName.trim()) {
    ElMessage.warning('请填写模型名称')
    return
  }
  if (!form.value.inputContract.trim() || !form.value.outputContract.trim()) {
    ElMessage.warning('请填写输入 / 输出契约，供校验与绑定时核对')
    return
  }
  submitting.value = true
  try {
    const payload: AiModelSaveInput = {
      id: props.model?.id,
      modelName: form.value.modelName,
      modelType: form.value.modelType,
      version: isEdit.value ? undefined : form.value.version,
      provider: form.value.provider,
      accessMode: form.value.accessMode,
      accessUrl: form.value.accessUrl,
      apiKey: form.value.apiKey || undefined,
      maxTokens: form.value.maxTokens,
      owner: form.value.owner,
      inputContract: form.value.inputContract,
      outputContract: form.value.outputContract,
      accuracy: form.value.accuracy,
      recall: form.value.recall,
      latencyMs: form.value.latencyMs,
      evalDatasetRef: form.value.evalDatasetRef || undefined,
      description: form.value.description,
      operator: form.value.operator,
      reason: form.value.reason
    }
    const res = await saveAiModelApi(payload)
    if (!res.data) {
      ElMessage.error('模型资产不存在，保存未生效')
      return
    }
    ElMessage.success(
      isEdit.value
        ? `已更新「${res.data.modelName}」的配置登记`
        : `已登记「${res.data.modelName}」（${res.data.modelCode}），当前为待验证，需完成评测后发布`
    )
    emit('success')
    visible.value = false
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <ElDialog v-model="visible" :title="title" width="680px">
    <div class="ai-me-section">基本信息</div>
    <div class="ai-me-grid">
      <div class="ai-me-field">
        <label>模型名称 *</label>
        <ElInput v-model="form.modelName" clearable placeholder="如：低空指挥对话模型" />
      </div>
      <div class="ai-me-field">
        <label>模型类型 *</label>
        <ElSelect v-model="form.modelType" filterable allow-create style="width: 100%">
          <ElOption v-for="item in modelTypes" :key="item" :label="item" :value="item" />
        </ElSelect>
      </div>
      <div class="ai-me-field">
        <label>版本号</label>
        <ElInput
          v-model="form.version"
          clearable
          :disabled="isEdit"
          placeholder="V1.0.0；编辑时版本由「维护」动作管理"
        />
      </div>
      <div class="ai-me-field">
        <label>负责人</label>
        <ElInput v-model="form.owner" clearable placeholder="如：算法组 · 对话能力" />
      </div>
    </div>

    <div class="ai-me-section">
      接入配置 · 配置参数
      <span class="ai-me-section__note">人工维护的静态登记，演示用，不真实发起调用</span>
    </div>
    <div class="ai-me-grid">
      <div class="ai-me-field">
        <label>供应商</label>
        <ElInput v-model="form.provider" clearable placeholder="如：幻方量化 DeepSeek" />
      </div>
      <div class="ai-me-field">
        <label>接入方式</label>
        <ElSelect v-model="form.accessMode" style="width: 100%">
          <ElOption v-for="item in AI_MODEL_ACCESS_MODES" :key="item" :label="item" :value="item" />
        </ElSelect>
      </div>
      <div class="ai-me-field ai-me-field--full">
        <label>接入链接</label>
        <ElInput
          v-model="form.accessUrl"
          clearable
          placeholder="如：https://dashscope.aliyuncs.com/api"
        />
      </div>
      <div class="ai-me-field">
        <label>认证密钥（API Key）</label>
        <ElInput
          v-model="form.apiKey"
          clearable
          show-password
          type="password"
          :placeholder="isEdit ? '留空保持不变；仅脱敏存储' : '仅脱敏存储，不用于真实调用'"
        />
      </div>
      <div class="ai-me-field">
        <label>最大 Token 数量</label>
        <ElInputNumber
          v-model="form.maxTokens"
          :min="0"
          :step="1024"
          :controls="false"
          placeholder="对话类模型填写"
          style="width: 100%"
        />
      </div>
    </div>

    <div class="ai-me-section">
      评测基准
      <span class="ai-me-section__note"
        >离线评测登记；运行指标（置信度、调用量）运行后由研判记录呈现</span
      >
    </div>
    <div class="ai-me-grid">
      <div class="ai-me-field">
        <label>准确率（%）</label>
        <ElInputNumber
          v-model="form.accuracy"
          :min="0"
          :max="100"
          :precision="1"
          style="width: 100%"
        />
      </div>
      <div class="ai-me-field">
        <label>召回率（%）</label>
        <ElInputNumber
          v-model="form.recall"
          :min="0"
          :max="100"
          :precision="1"
          style="width: 100%"
        />
      </div>
      <div class="ai-me-field">
        <label>平均推理耗时（ms）</label>
        <ElInputNumber v-model="form.latencyMs" :min="0" style="width: 100%" />
      </div>
      <div class="ai-me-field">
        <label>评测依据（测试数据集）</label>
        <ElSelect
          v-model="form.evalDatasetRef"
          clearable
          placeholder="尚未绑定"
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
      <div class="ai-me-field ai-me-field--full">
        <label>输入契约 *</label>
        <ElInput
          v-model="form.inputContract"
          clearable
          placeholder="输入字段、量纲、来源与时间语义"
        />
      </div>
      <div class="ai-me-field ai-me-field--full">
        <label>输出契约 *</label>
        <ElInput v-model="form.outputContract" clearable placeholder="输出结论字段与置信度口径" />
      </div>
      <div class="ai-me-field ai-me-field--full">
        <label>模型说明</label>
        <ElInput
          v-model="form.description"
          type="textarea"
          :rows="2"
          placeholder="用途、适用边界与演示口径"
        />
      </div>
    </div>

    <div class="ai-me-section">登记留痕</div>
    <div class="ai-me-grid">
      <div class="ai-me-field">
        <label>操作人</label>
        <ElInput v-model="form.operator" clearable />
      </div>
      <div class="ai-me-field ai-me-field--full">
        <label>登记原因</label>
        <ElInput
          v-model="form.reason"
          clearable
          :placeholder="
            isEdit ? '更新配置参数与评测基准登记' : '登记新模型资产，待完成评测基准校验后发布'
          "
        />
      </div>
    </div>
    <p class="ai-me-hint"
      >新增资产默认「待验证」、不绑定智能应用；版本发布与阶段流转仍走模型行的「维护」动作，全部写入变更记录。</p
    >

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="submit">保存登记</ElButton>
    </template>
  </ElDialog>
</template>

<style scoped lang="less">
.ai-me-section {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 4px 0 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--el-border-color-lighter);
  color: var(--el-text-color-primary);
  font-size: 13px;
  font-weight: 500;

  &:first-child {
    padding-top: 0;
    border-top: 0;
  }

  &__note {
    color: var(--el-text-color-secondary);
    font-size: 12px;
    font-weight: 400;
  }
}

.ai-me-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 16px;
}

.ai-me-field {
  margin-bottom: 12px;

  &--full {
    grid-column: 1 / -1;
  }

  > label {
    display: block;
    margin-bottom: 6px;
    color: var(--el-text-color-regular);
    font-size: 12px;
  }
}

.ai-me-hint {
  margin: 4px 0 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.6;
}
</style>
