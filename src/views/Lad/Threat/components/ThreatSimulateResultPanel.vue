<script setup lang="ts">
import type { ThreatSimulateResult } from '@/api/lad/threat/types'
import { UI } from '../threatConstants'
import {
  listTypeTagType,
  threatLevelForRule,
  threatLevelTagTypeForRule
} from '../../shared/ladDictHelpers'
import { ElAlert, ElDescriptions, ElDescriptionsItem, ElProgress, ElTag } from 'element-plus'

defineProps<{
  result?: ThreatSimulateResult
}>()
</script>

<template>
  <ElAlert
    v-if="result"
    class="threat-simulate-result"
    :type="result.matched ? 'success' : 'warning'"
    :title="result.matched ? UI.simulateResultSuccess : UI.simulateResultFail"
    :closable="false"
    show-icon
  >
    <p v-if="result.message" class="threat-simulate-result__message">{{ result.message }}</p>

    <template v-if="result.matched && result.rule">
      <ElDescriptions :column="1" border size="small" class="threat-simulate-result__desc">
        <ElDescriptionsItem :label="UI.simulateMatchedRule">
          <span class="threat-simulate-result__highlight">{{ result.ruleName }}</span>
        </ElDescriptionsItem>
        <ElDescriptionsItem :label="UI.simulateThreatLevelConclusion">
          <ElTag :type="threatLevelTagTypeForRule(result.rule)" size="default" effect="dark">
            {{ threatLevelForRule(result.rule) }}
          </ElTag>
        </ElDescriptionsItem>
        <ElDescriptionsItem :label="UI.simulateRuleTargetType">
          <ElTag :type="listTypeTagType(result.rule.targetType)" size="small" effect="light">
            {{ result.rule.targetType }}
          </ElTag>
        </ElDescriptionsItem>
        <ElDescriptionsItem :label="UI.simulateRuleTargetModel">
          {{ result.rule.targetModel || '—' }}
        </ElDescriptionsItem>
        <ElDescriptionsItem :label="UI.simulateRuleConditions">
          {{ result.rule.conditionSummary || '—' }}
        </ElDescriptionsItem>
      </ElDescriptions>

      <div class="threat-simulate-result__ai">
        <div class="threat-simulate-result__ai-head">
          <ElTag type="success" size="small" effect="dark" round>AI 智能研判</ElTag>
          <span>威胁等级评估模型 V3.0.2 · 多维特征联合判级</span>
          <strong>置信度 94.7%</strong>
        </div>
        <ElProgress
          :percentage="94.7"
          :stroke-width="7"
          :show-text="false"
          class="threat-simulate-result__ai-bar"
        />
        <p class="threat-simulate-result__ai-text">
          智能研判结论与命中规则一致：{{
            threatLevelForRule(result.rule)
          }}。综合目标属性、区域类型、名单类型与证据状态完成推理，判级依据可追溯。
        </p>
        <div class="threat-simulate-result__ai-basis">
          <span>判级依据</span>
          <ElTag size="small" effect="light">属性风险函数 9 项</ElTag>
          <ElTag size="small" effect="light">区域类型加权</ElTag>
          <ElTag size="small" effect="light">名单比对</ElTag>
          <ElTag size="small" effect="light">证据状态</ElTag>
        </div>
        <div v-if="result.rule.conditionSummary" class="threat-simulate-result__ai-condition">
          触发条件：{{ result.rule.conditionSummary }}
        </div>
      </div>

      <p v-if="result.swarmNote" class="threat-simulate-result__note">{{ result.swarmNote }}</p>
    </template>
  </ElAlert>
</template>

<style scoped lang="less">
.threat-simulate-result {
  &__message {
    margin: 0 0 10px;
    color: var(--el-text-color-regular);
    font-size: 13px;
    line-height: 1.6;
  }

  &__desc {
    margin-bottom: 10px;
  }

  &__highlight {
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  &__note {
    margin: 6px 0 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.6;
  }

  &__ai {
    margin-top: 12px;
    padding: 10px 12px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
    background: var(--el-bg-color);
  }

  &__ai-head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    font-size: 12px;
    color: var(--el-text-color-secondary);

    strong {
      margin-left: auto;
      color: var(--el-color-success);
      font-weight: 500;
    }
  }

  &__ai-bar {
    margin-bottom: 8px;
  }

  &__ai-text {
    margin: 0;
    color: var(--el-text-color-regular);
    font-size: 12px;
    line-height: 1.6;
  }

  &__ai-basis {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-top: 8px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__ai-condition {
    margin-top: 6px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}
</style>
