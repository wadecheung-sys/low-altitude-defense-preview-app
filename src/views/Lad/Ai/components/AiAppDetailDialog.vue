<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ElAlert,
  ElDescriptions,
  ElDescriptionsItem,
  ElDialog,
  ElProgress,
  ElTag
} from 'element-plus'
import { getAiModelDetailApi } from '@/api/lad/ai'
import type { AiAppItem, AiModelItem } from '@/api/lad/ai'
import { confidenceTagType, modelStageTagType, UI } from '../aiConstants'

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

/** 应用绑定的是模型的某个已发布版本；这里把绑定关系与资产当前状态显式说出来 */
const boundModel = ref<AiModelItem | null>(null)
const versionMismatch = computed(
  () => !!boundModel.value && !!props.app && props.app.version !== boundModel.value.version
)
const modelUnavailable = computed(() => !!boundModel.value && boundModel.value.status !== '已发布')

watch(
  () => [props.modelValue, props.app?.id],
  async () => {
    if (!props.modelValue || !props.app) {
      boundModel.value = null
      return
    }
    const res = await getAiModelDetailApi({ id: props.app.modelId })
    boundModel.value = res.data ?? null
  },
  { immediate: true }
)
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
        <ElDescriptionsItem label="绑定模型版本">
          {{ boundModel?.version || '—' }}
          <ElTag
            v-if="boundModel"
            :type="versionMismatch ? 'warning' : 'success'"
            size="small"
            effect="light"
          >
            {{ versionMismatch ? '版本滞后' : '绑定一致' }}
          </ElTag>
        </ElDescriptionsItem>
        <ElDescriptionsItem label="模型生命周期">
          <template v-if="boundModel">
            <ElTag :type="modelStageTagType(boundModel.status)" size="small" effect="light">
              {{ boundModel.status }}
            </ElTag>
            <span class="ai-detail-desc__sub"
              >评测基准 {{ boundModel.evalDatasetRef || '未指定' }}</span
            >
          </template>
          <template v-else>—</template>
        </ElDescriptionsItem>
        <ElDescriptionsItem label="累计调用">{{ app.invokeCount }} 次</ElDescriptionsItem>
        <ElDescriptionsItem label="最近调用">{{ app.lastInvokedAt }}</ElDescriptionsItem>
        <ElDescriptionsItem label="输入契约" :span="2">{{ app.inputContract }}</ElDescriptionsItem>
        <ElDescriptionsItem label="输出结论" :span="2">{{
          app.outputConclusion
        }}</ElDescriptionsItem>
        <ElDescriptionsItem label="应用说明" :span="2">{{ app.description }}</ElDescriptionsItem>
      </ElDescriptions>

      <ElAlert
        v-if="versionMismatch || modelUnavailable"
        type="warning"
        :closable="false"
        show-icon
        title="绑定关系需确认"
        :description="
          modelUnavailable
            ? `绑定模型当前为「${boundModel?.status}」，只有已发布版本可被调用，请到算法模型资产维护。`
            : `应用版本快照 ${app.version} 与模型当前版本 ${boundModel?.version} 不一致，可在算法模型资产发布新版本时同步。`
        "
        class="ai-detail-alert"
      />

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

  &__sub {
    margin-left: 8px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}

.ai-detail-alert {
  margin-bottom: 14px;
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
