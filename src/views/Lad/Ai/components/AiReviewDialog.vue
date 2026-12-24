<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  ElAlert,
  ElButton,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElSelect
} from 'element-plus'
import { AI_FEEDBACK_TAGS, reviewAiInferenceApi } from '@/api/lad/ai'
import type { AiFeedbackTag, AiInferenceItem } from '@/api/lad/ai'

const props = defineProps<{
  modelValue: boolean
  row?: AiInferenceItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'success'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})

const submitting = ref(false)
const form = reactive({
  action: '已确认' as '已确认' | '已驳回',
  reviewer: '值班员',
  feedbackTag: '' as AiFeedbackTag | '',
  reviewOpinion: ''
})

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    form.action = '已确认'
    form.reviewer = '值班员'
    form.feedbackTag = ''
    form.reviewOpinion = ''
  }
)

async function submit() {
  if (!props.row) return
  submitting.value = true
  try {
    const res = await reviewAiInferenceApi({
      id: props.row.id,
      action: form.action,
      reviewer: form.reviewer,
      reviewOpinion: form.reviewOpinion,
      feedbackTag: form.feedbackTag || undefined
    })
    if (!res.data) {
      ElMessage.warning('该记录已复核，无需重复提交')
    } else {
      ElMessage.success(form.action === '已确认' ? '已确认研判结论' : '已驳回研判结论')
      emit('success')
      visible.value = false
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <ElDialog v-model="visible" title="人工复核 · 研判结论" width="560px">
    <template v-if="row">
      <ElAlert
        class="ai-review-hint"
        type="info"
        :closable="false"
        title="AI 只输出结论，确认或驳回由人完成"
        description="复核结果与反馈标签会回流到采纳率口径，作为评价方法编制的演示素材；不代表处置动作已执行。"
        show-icon
      />
      <div class="ai-review-summary">
        <div class="ai-review-summary__label">{{ row.appName }} · {{ row.id }}</div>
        <div class="ai-review-summary__conclusion">{{ row.conclusion }}</div>
        <div class="ai-review-summary__meta">
          置信度 {{ row.confidence }}% · {{ row.inferredAt }} · {{ row.triggerSource }}
        </div>
      </div>
      <ElForm label-width="96px" class="ai-review-form">
        <ElFormItem label="复核结论">
          <ElRadioGroup v-model="form.action">
            <ElRadio value="已确认">确认结论</ElRadio>
            <ElRadio value="已驳回">驳回结论</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElFormItem label="复核人">
          <ElInput v-model="form.reviewer" placeholder="请输入复核人" />
        </ElFormItem>
        <ElFormItem label="反馈标签">
          <ElSelect v-model="form.feedbackTag" clearable placeholder="可选" style="width: 100%">
            <ElOption v-for="tag in AI_FEEDBACK_TAGS" :key="tag" :label="tag" :value="tag" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="复核意见">
          <ElInput
            v-model="form.reviewOpinion"
            type="textarea"
            :rows="3"
            placeholder="可填写结论依据、来源缺失说明或处置建议偏差"
          />
        </ElFormItem>
      </ElForm>
    </template>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="submit">提交复核</ElButton>
    </template>
  </ElDialog>
</template>

<style scoped lang="less">
.ai-review-hint {
  margin-bottom: 14px;
}

.ai-review-summary {
  margin-bottom: 16px;
  padding: 12px 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;

  &__label {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  &__conclusion {
    margin: 6px 0;
    color: var(--el-text-color-primary);
    font-size: 13px;
    line-height: 1.6;
  }

  &__meta {
    color: var(--el-text-color-placeholder);
    font-size: 12px;
  }
}
</style>
