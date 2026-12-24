<script setup lang="ts">
import { computed } from 'vue'
import { ElDescriptions, ElDescriptionsItem, ElDialog, ElProgress, ElTag } from 'element-plus'
import type { AiAppItem } from '@/api/lad/ai'
import { confidenceTagType, UI } from '../aiConstants'

const props = defineProps<{
  modelValue: boolean
  app?: AiAppItem | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})
</script>

<template>
  <ElDialog v-model="visible" :title="app?.appName || '智能应用详情'" width="760px">
    <template v-if="app">
      <div class="ai-detail-head">
        <ElTag type="primary" effect="light">{{ app.appCode }}</ElTag>
        <ElTag effect="light">{{ app.category }}</ElTag>
        <ElTag effect="light">{{ app.stage }}环节</ElTag>
        <ElTag :type="app.status === '运行中' ? 'success' : 'info'" effect="dark" round>
          {{ app.status }}
        </ElTag>
        <span class="ai-detail-head__version">{{ app.version }}</span>
      </div>

      <ElDescriptions :column="2" border size="small" class="ai-detail-desc">
        <ElDescriptionsItem label="关联模型">{{ app.modelName }}</ElDescriptionsItem>
        <ElDescriptionsItem label="作用环节">{{ app.stage }}</ElDescriptionsItem>
        <ElDescriptionsItem label="累计调用">{{ app.invokeCount }} 次</ElDescriptionsItem>
        <ElDescriptionsItem label="最近调用">{{ app.lastInvokedAt }}</ElDescriptionsItem>
        <ElDescriptionsItem label="输入契约" :span="2">{{ app.inputContract }}</ElDescriptionsItem>
        <ElDescriptionsItem label="输出结论" :span="2">{{
          app.outputConclusion
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="应用说明" :span="2">{{ app.description }}</ElDescriptionsItem>
      </ElDescriptions>

      <div class="ai-detail-block">
        <div class="ai-detail-block__title">能力点</div>
        <div class="ai-detail-block__tags">
          <ElTag v-for="point in app.capabilityPoints" :key="point" effect="plain" class="mr-8px">
            {{ point }}
          </ElTag>
        </div>
      </div>

      <div class="ai-detail-block">
        <div class="ai-detail-block__title">{{ UI.confidence }}（近期均值）</div>
        <div class="ai-detail-block__confidence">
          <ElProgress
            :percentage="app.confidence"
            :stroke-width="12"
            :color="confidenceTagType(app.confidence) === 'success' ? '#67c23a' : '#409eff'"
            :show-text="false"
          />
          <span class="ai-detail-block__value">{{ app.confidence }}%</span>
        </div>
      </div>
    </template>
  </ElDialog>
</template>

<style scoped lang="less">
.ai-detail-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;

  &__version {
    margin-left: auto;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}

.ai-detail-desc {
  margin-bottom: 16px;
}

.ai-detail-block {
  margin-top: 14px;

  &__title {
    margin-bottom: 8px;
    color: var(--el-text-color-regular);
    font-size: 13px;
    font-weight: 500;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 0;
  }

  &__confidence {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  &__value {
    color: var(--el-text-color-primary);
    font-size: 14px;
    font-weight: 500;
    white-space: nowrap;
  }
}
</style>
