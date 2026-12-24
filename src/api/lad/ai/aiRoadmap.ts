import type { AiRoadmapItem } from './types'

/** 演示态能力规划：显式呈现覆盖缺口，避免「已具备 AI 能力」被理解为全覆盖。 */
export const AI_ROADMAP: AiRoadmapItem[] = [
  {
    id: 'ai-road-01',
    name: '跨区协同意图推演',
    category: '航迹预测',
    stage: '发现',
    expected: '规划中 · 待评价方法编制',
    description: '在单目标意图预测基础上叠加多目标协同关系与跨防区交接语义。'
  },
  {
    id: 'ai-road-02',
    name: '处置效果智能评估',
    category: '预案推荐',
    stage: '处置',
    expected: '规划中 · 待人工复核样本积累',
    description: '基于处置回执与复核反馈评估预案有效性，形成推荐排序的迭代依据。'
  },
  {
    id: 'ai-road-03',
    name: '事件知识图谱沉淀',
    category: '复盘摘要',
    stage: '结束',
    expected: '规划中 · 待数据治理口径统一',
    description: '把历史事件、目标、证据链与处置结果沉淀为可检索的关系化知识。'
  }
]
