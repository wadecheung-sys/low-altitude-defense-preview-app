<script setup lang="ts">
import { ElTag } from 'element-plus'
import type { AiEvidenceItem } from '@/api/lad/ai'

defineProps<{
  items: AiEvidenceItem[]
  title?: string
}>()

const FLOW = ['原始观测', '时空归一化', '特征提取', '模型推理', '结论生成']
</script>

<template>
  <div class="ai-evidence-chain">
    <div class="ai-evidence-chain__title">
      {{ title || '证据链追溯' }}（{{ items.length }} 项）
    </div>
    <div class="ai-evidence-chain__flow">
      <template v-for="(stage, index) in FLOW" :key="stage">
        <span class="ai-evidence-chain__stage">{{ stage }}</span>
        <span v-if="index < FLOW.length - 1" class="ai-evidence-chain__arrow">→</span>
      </template>
    </div>
    <div class="ai-evidence-chain__list">
      <div
        v-for="(item, index) in items"
        :key="`${item.label}-${index}`"
        class="ai-evidence-chain__item"
      >
        <span class="ai-evidence-chain__dot">{{ index + 1 }}</span>
        <div class="ai-evidence-chain__body">
          <div class="ai-evidence-chain__head">
            <span class="ai-evidence-chain__label">{{ item.label }}</span>
            <ElTag v-if="item.source" size="small" effect="plain" type="info">
              {{ item.source }}
            </ElTag>
          </div>
          <div class="ai-evidence-chain__value">{{ item.value }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="less">
.ai-evidence-chain {
  &__title {
    margin-bottom: 10px;
    color: var(--el-text-color-primary);
    font-size: 13px;
    font-weight: 500;
  }

  &__flow {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 14px;
    padding: 8px 10px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
    background: var(--el-fill-color-blank);
  }

  &__stage {
    color: var(--el-color-primary);
    font-size: 12px;
  }

  &__arrow {
    color: var(--el-text-color-placeholder);
    font-size: 12px;
  }

  &__list {
    display: flex;
    flex-direction: column;
  }

  &__item {
    display: flex;
    gap: 10px;
    padding-bottom: 12px;
    position: relative;

    &:not(:last-child)::before {
      content: '';
      position: absolute;
      left: 10px;
      top: 22px;
      bottom: 0;
      width: 1px;
      background: var(--el-border-color-lighter);
    }
  }

  &__dot {
    flex: 0 0 21px;
    width: 21px;
    height: 21px;
    border-radius: 50%;
    background: var(--el-color-primary-light-8);
    color: var(--el-color-primary);
    font-size: 12px;
    line-height: 21px;
    text-align: center;
  }

  &__body {
    flex: 1;
    min-width: 0;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 3px;
  }

  &__label {
    color: var(--el-text-color-primary);
    font-size: 13px;
  }

  &__value {
    color: var(--el-text-color-regular);
    font-size: 12px;
    line-height: 1.6;
    word-break: break-all;
  }
}
</style>
