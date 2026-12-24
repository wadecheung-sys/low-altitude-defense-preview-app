import type { AiPlaybookItem } from './types'

/**
 * 演示态测试数据集：每条 = 一组预设输入样本（态势 / 目标 / 事件）+ 一条链路步骤清单，
 * 按「发现 → 评估 → 处置 → 结束」串联已登记的智能应用，每步选一个预设场景，
 * 上一环结论作为下一环的链路上下文写入研判记录。
 * 用于原型编码阶段表达「数据集 → 批量试运行 → 研判记录 → 人工复核」的验证思路，
 * 不实现任何调度或自动执行能力。
 */
export const AI_PLAYBOOKS: AiPlaybookItem[] = [
  {
    id: 'ai-play-01',
    code: 'PB-APPROACH',
    name: '核岛方向抵近',
    situation: '非合作目标从预警区向核心区高速抵近',
    description: '从多源识别、意图预测到威胁判级与预案推荐，完整走一遍发现—评估—处置链路。',
    targetId: 'UAV-20261224-0031',
    eventId: 'EVT-20261224-0031',
    steps: [
      {
        appId: 'ai-app-01',
        scenarioId: 'fuse-approach',
        stage: '发现',
        note: '先由多源观测建立统一目标身份'
      },
      {
        appId: 'ai-app-02',
        scenarioId: 'traj-intrusion',
        stage: '发现',
        note: '基于连续航迹给出侵入概率与意图标签'
      },
      {
        appId: 'ai-app-03',
        scenarioId: 'risk-critical',
        stage: '评估',
        note: '融合区域与名单信息输出威胁等级和判级依据'
      },
      {
        appId: 'ai-app-06',
        scenarioId: 'plan-drive',
        stage: '处置',
        note: '按威胁等级与设备状态推荐处置预案'
      }
    ]
  },
  {
    id: 'ai-play-02',
    code: 'PB-SWARM',
    name: '4 机协同蜂群',
    situation: '多机编队协同机动进入预警区',
    description: '重点展示蜂群识别、威胁研判与面向编队的处置模式推荐。',
    targetId: 'UAV-20261224-0044',
    eventId: 'EVT-20261224-0044',
    steps: [
      {
        appId: 'ai-app-01',
        scenarioId: 'fuse-cooperative',
        stage: '发现',
        note: '多源观测关联出多个独立目标'
      },
      {
        appId: 'ai-app-04',
        scenarioId: 'swarm-4',
        stage: '评估',
        note: '识别编队规模与协同度'
      },
      {
        appId: 'ai-app-03',
        scenarioId: 'risk-high',
        stage: '评估',
        note: '按蜂群特征上调威胁判级'
      },
      {
        appId: 'ai-app-06',
        scenarioId: 'plan-backup',
        stage: '处置',
        note: '在备用设备状态下给出联动处置建议'
      }
    ]
  },
  {
    id: 'ai-play-03',
    code: 'PB-EO-FALSE',
    name: '光电虚警复核',
    situation: '观测源缺失、疑似鸟类虚警',
    description: '展示降级识别、光电复核与低威胁判级，体现证据链与来源可信度的作用。',
    targetId: 'UAV-20261224-0052',
    eventId: 'EVT-20261224-0052',
    steps: [
      {
        appId: 'ai-app-01',
        scenarioId: 'fuse-degraded',
        stage: '发现',
        note: '观测源缺失时降级为雷达单源识别'
      },
      {
        appId: 'ai-app-05',
        scenarioId: 'eo-bird',
        stage: '评估',
        note: '光电图像复核排除小型多旋翼'
      },
      {
        appId: 'ai-app-03',
        scenarioId: 'risk-none',
        stage: '评估',
        note: '结合复核结论下调威胁等级'
      }
    ]
  }
]

export function getAiPlaybook(id: string): AiPlaybookItem | undefined {
  return AI_PLAYBOOKS.find((item) => item.id === id)
}
